-- HERO Incremental Migration 008: Security, RLS Subquery Fixes, Atomic RPCs, and Integrity Hardening
-- Preserves all existing tables and data. Zero destructive operations.

-- ============================================================================
-- 1. RATE LIMIT BUCKETS TABLE (Serverless-safe DB-backed rate limiting)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.rate_limit_buckets (
  bucket_key TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  hit_count INTEGER NOT NULL DEFAULT 1
);

ALTER TABLE public.rate_limit_buckets ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.consume_rate_limit(
  p_key TEXT,
  p_limit INTEGER,
  p_window_seconds INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := NOW();
  v_row public.rate_limit_buckets%ROWTYPE;
BEGIN
  IF p_key IS NULL OR TRIM(p_key) = '' OR p_limit <= 0 OR p_window_seconds <= 0 THEN
    RETURN FALSE;
  END IF;

  SELECT * INTO v_row
  FROM public.rate_limit_buckets
  WHERE bucket_key = p_key
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.rate_limit_buckets (bucket_key, window_start, hit_count)
    VALUES (p_key, v_now, 1)
    ON CONFLICT (bucket_key) DO UPDATE
      SET hit_count = CASE
            WHEN public.rate_limit_buckets.window_start + make_interval(secs => p_window_seconds) <= v_now THEN 1
            ELSE public.rate_limit_buckets.hit_count + 1
          END,
          window_start = CASE
            WHEN public.rate_limit_buckets.window_start + make_interval(secs => p_window_seconds) <= v_now THEN v_now
            ELSE public.rate_limit_buckets.window_start
          END;
    RETURN TRUE;
  END IF;

  IF v_row.window_start + make_interval(secs => p_window_seconds) <= v_now THEN
    UPDATE public.rate_limit_buckets
    SET window_start = v_now, hit_count = 1
    WHERE bucket_key = p_key;
    RETURN TRUE;
  END IF;

  IF v_row.hit_count >= p_limit THEN
    RETURN FALSE;
  END IF;

  UPDATE public.rate_limit_buckets
  SET hit_count = hit_count + 1
  WHERE bucket_key = p_key;

  RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER) TO authenticated;

-- ============================================================================
-- 2. SECURITY DEFINER RLS HELPER FUNCTIONS (Fixes recursive/blocked subqueries)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.can_respond_to_request(req_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.blood_requests br
    JOIN public.profiles p ON p.id = br.requester_id
    WHERE br.id = req_id
      AND br.requester_id <> auth.uid()
      AND br.status IN ('active', 'partially_fulfilled')
      AND p.account_status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_approved(org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organizations o
    JOIN public.profiles p ON p.id = o.owner_user_id
    WHERE o.id = org_id
      AND o.verification_status = 'approved'
      AND p.account_status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_accepting_voluntary(org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organizations o
    JOIN public.profiles p ON p.id = o.owner_user_id
    WHERE o.id = org_id
      AND o.verification_status = 'approved'
      AND o.accepting_voluntary_donors = TRUE
      AND o.donation_status IN ('accepting_walk_in', 'appointment_required')
      AND p.account_status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_owner(org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organizations o
    WHERE o.id = org_id
      AND o.owner_user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_camp_open_for_registration(p_camp_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.donation_camps c
    JOIN public.organizations o ON o.id = c.organization_id
    JOIN public.profiles p ON p.id = o.owner_user_id
    WHERE c.id = p_camp_id
      AND o.verification_status = 'approved'
      AND p.account_status = 'active'
      AND c.status IN ('upcoming', 'ongoing')
      AND c.event_date >= CURRENT_DATE
      AND (c.registration_deadline IS NULL OR c.registration_deadline > NOW())
  );
$$;

CREATE OR REPLACE FUNCTION public.is_camp_org_owner(p_camp_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.donation_camps c
    JOIN public.organizations o ON o.id = c.organization_id
    WHERE c.id = p_camp_id
      AND o.owner_user_id = auth.uid()
  );
$$;

-- ============================================================================
-- 3. HARDEN PROFILE TRIGGER, ORG TRIGGER & ADMIN FKs
-- ============================================================================
CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_is_admin BOOLEAN;
BEGIN
  IF auth.uid() IS NULL OR current_setting('role', TRUE) = 'service_role' THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'super_admin' AND account_status = 'active'
  ) INTO caller_is_admin;

  IF NOT caller_is_admin THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      -- Only allow individual -> organization transition when user owns an organization row.
      IF NOT (
        OLD.role = 'individual'
        AND NEW.role = 'organization'
        AND EXISTS (SELECT 1 FROM public.organizations o WHERE o.owner_user_id = NEW.id)
      ) THEN
        RAISE EXCEPTION 'Unauthorized role modification';
      END IF;
    END IF;

    IF NEW.account_status IS DISTINCT FROM OLD.account_status THEN
      -- Allow self-deactivation ONLY to 'suspended' if triggered via verified deactivation RPC; block unsuspending
      IF NOT (OLD.account_status = 'active' AND NEW.account_status = 'suspended' AND current_setting('hero.allow_self_deactivate', TRUE) = 'true') THEN
        RAISE EXCEPTION 'Unauthorized account_status modification';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

ALTER TABLE public.organizations
  DROP CONSTRAINT IF EXISTS organizations_verified_by_fkey;
ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_verified_by_fkey
  FOREIGN KEY (verified_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.user_reports
  DROP CONSTRAINT IF EXISTS user_reports_resolved_by_fkey;
ALTER TABLE public.user_reports
  ADD CONSTRAINT user_reports_resolved_by_fkey
  FOREIGN KEY (resolved_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Privacy-by-default on handle_new_user(): contact_sharing_consent defaults FALSE unless explicitly passed
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_display_name TEXT;
  v_intent TEXT;
  v_blood_group TEXT;
  v_dob DATE;
  v_completed BOOLEAN;
BEGIN
  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'name'), ''),
    split_part(COALESCE(NEW.email, 'HERO Member'), '@', 1)
  );
  v_display_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'display_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'name'), ''),
    v_full_name
  );

  v_intent := CASE
    WHEN (NEW.raw_user_meta_data ->> 'account_intent') IN ('donor', 'seeker', 'both')
      THEN (NEW.raw_user_meta_data ->> 'account_intent')
    ELSE 'both'
  END;

  BEGIN
    v_dob := NULLIF(TRIM(NEW.raw_user_meta_data ->> 'date_of_birth'), '')::DATE;
  EXCEPTION WHEN OTHERS THEN
    v_dob := NULL;
  END;

  v_completed :=
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'phone'), '') IS NOT NULL
    AND v_dob IS NOT NULL
    AND (NEW.raw_user_meta_data ->> 'terms_accepted') = 'true';

  INSERT INTO public.profiles (
    id,
    full_name,
    display_name,
    email,
    phone,
    date_of_birth,
    state,
    district,
    city,
    locality,
    role,
    account_intent,
    profile_completed,
    terms_accepted_at,
    privacy_accepted_at
  ) VALUES (
    NEW.id,
    v_full_name,
    v_display_name,
    COALESCE(NEW.email, ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'phone'), ''),
    v_dob,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'state'), ''), 'Meghalaya'),
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'district'), ''), 'East Khasi Hills'),
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'city'), ''), 'Shillong'),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'locality'), ''),
    'individual',
    v_intent,
    v_completed,
    CASE WHEN (NEW.raw_user_meta_data ->> 'terms_accepted') = 'true' THEN NOW() ELSE NULL END,
    CASE WHEN (NEW.raw_user_meta_data ->> 'terms_accepted') = 'true' THEN NOW() ELSE NULL END
  )
  ON CONFLICT (id) DO NOTHING;

  v_blood_group := NULLIF(TRIM(NEW.raw_user_meta_data ->> 'blood_group'), '');
  IF v_intent IN ('donor', 'both')
     AND v_blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') THEN
    INSERT INTO public.donor_profiles (
      user_id,
      display_name,
      blood_group,
      state,
      district,
      city,
      locality,
      availability,
      public_listing_consent,
      contact_sharing_consent
    ) VALUES (
      NEW.id,
      v_display_name,
      v_blood_group,
      COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'state'), ''), 'Meghalaya'),
      COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'district'), ''), 'East Khasi Hills'),
      COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'city'), ''), 'Shillong'),
      NULLIF(TRIM(NEW.raw_user_meta_data ->> 'locality'), ''),
      'available',
      TRUE,
      (NEW.raw_user_meta_data ->> 'contact_sharing_consent') = 'true'
    )
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- ============================================================================
-- 4. FIX RLS POLICIES ACROSS TABLES (No blocked subqueries + active user checks)
-- ============================================================================

-- profiles update
DROP POLICY IF EXISTS "profiles_owner_or_admin_update" ON public.profiles;
CREATE POLICY "profiles_owner_or_admin_update" ON public.profiles
  FOR UPDATE
  USING ((auth.uid() = id AND account_status = 'active') OR public.is_super_admin())
  WITH CHECK (auth.uid() = id OR public.is_super_admin());

-- donor_profiles update
DROP POLICY IF EXISTS "donor_profiles_owner_or_admin_update" ON public.donor_profiles;
CREATE POLICY "donor_profiles_owner_or_admin_update" ON public.donor_profiles
  FOR UPDATE
  USING ((auth.uid() = user_id AND public.is_active_user()) OR public.is_super_admin())
  WITH CHECK ((auth.uid() = user_id AND public.is_active_user()) OR public.is_super_admin());

-- blood_requests update
DROP POLICY IF EXISTS "blood_requests_owner_or_admin_update" ON public.blood_requests;
CREATE POLICY "blood_requests_owner_or_admin_update" ON public.blood_requests
  FOR UPDATE
  USING ((auth.uid() = requester_id AND public.is_active_user()) OR public.is_super_admin())
  WITH CHECK ((auth.uid() = requester_id AND public.is_active_user()) OR public.is_super_admin());

-- request_responses insert & update
DROP POLICY IF EXISTS "request_responses_donor_insert" ON public.request_responses;
CREATE POLICY "request_responses_donor_insert" ON public.request_responses
  FOR INSERT
  WITH CHECK (
    auth.uid() = donor_user_id
    AND public.is_active_user()
    AND public.can_respond_to_request(request_id)
  );

DROP POLICY IF EXISTS "request_responses_update" ON public.request_responses;
CREATE POLICY "request_responses_update" ON public.request_responses
  FOR UPDATE
  USING (
    public.is_super_admin()
    OR (
      public.is_active_user()
      AND (auth.uid() = donor_user_id OR public.is_request_owner(request_id))
    )
  )
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_active_user()
      AND (
        public.is_request_owner(request_id)
        OR (
          auth.uid() = donor_user_id
          AND status IN ('interested', 'withdrawn')
        )
      )
    )
  );

-- organizations update
DROP POLICY IF EXISTS "organizations_owner_or_admin_update" ON public.organizations;
CREATE POLICY "organizations_owner_or_admin_update" ON public.organizations
  FOR UPDATE
  USING ((auth.uid() = owner_user_id AND public.is_active_user()) OR public.is_super_admin())
  WITH CHECK ((auth.uid() = owner_user_id AND public.is_active_user()) OR public.is_super_admin());

-- donation_centers select & write
DROP POLICY IF EXISTS "donation_centers_select" ON public.donation_centers;
CREATE POLICY "donation_centers_select" ON public.donation_centers
  FOR SELECT
  USING (
    public.is_super_admin()
    OR public.is_org_owner(organization_id)
    OR public.is_org_approved(organization_id)
  );

DROP POLICY IF EXISTS "donation_centers_owner_write" ON public.donation_centers;
CREATE POLICY "donation_centers_owner_write" ON public.donation_centers
  FOR ALL
  USING (
    public.is_super_admin()
    OR (public.is_org_owner(organization_id) AND public.is_active_user())
  )
  WITH CHECK (
    public.is_super_admin()
    OR (public.is_org_owner(organization_id) AND public.is_active_user())
  );

-- organization_requests select & update
DROP POLICY IF EXISTS "org_requests_select" ON public.organization_requests;
CREATE POLICY "org_requests_select" ON public.organization_requests
  FOR SELECT
  USING (
    public.is_super_admin()
    OR public.is_org_owner(organization_id)
    OR public.is_org_approved(organization_id)
  );

DROP POLICY IF EXISTS "org_requests_owner_or_admin_update" ON public.organization_requests;
CREATE POLICY "org_requests_owner_or_admin_update" ON public.organization_requests
  FOR UPDATE
  USING (
    public.is_super_admin()
    OR (public.is_org_owner(organization_id) AND public.is_active_user())
  )
  WITH CHECK (
    public.is_super_admin()
    OR (public.is_org_owner(organization_id) AND public.is_active_user())
  );

-- organization_appointments select, insert & update
DROP POLICY IF EXISTS "org_appointments_select" ON public.organization_appointments;
CREATE POLICY "org_appointments_select" ON public.organization_appointments
  FOR SELECT
  USING (
    auth.uid() = donor_user_id
    OR public.is_super_admin()
    OR public.is_org_owner(organization_id)
  );

DROP POLICY IF EXISTS "org_appointments_donor_insert" ON public.organization_appointments;
CREATE POLICY "org_appointments_donor_insert" ON public.organization_appointments
  FOR INSERT
  WITH CHECK (
    auth.uid() = donor_user_id
    AND public.is_active_user()
    AND public.is_org_accepting_voluntary(organization_id)
  );

DROP POLICY IF EXISTS "org_appointments_update" ON public.organization_appointments;
CREATE POLICY "org_appointments_update" ON public.organization_appointments
  FOR UPDATE
  USING (
    public.is_super_admin()
    OR (
      public.is_active_user()
      AND (auth.uid() = donor_user_id OR public.is_org_owner(organization_id))
    )
  )
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_active_user()
      AND (
        public.is_org_owner(organization_id)
        OR (auth.uid() = donor_user_id AND status = 'cancelled')
      )
    )
  );

-- donation_camps select & update
DROP POLICY IF EXISTS "donation_camps_select" ON public.donation_camps;
CREATE POLICY "donation_camps_select" ON public.donation_camps
  FOR SELECT
  USING (
    public.is_super_admin()
    OR public.is_org_owner(organization_id)
    OR public.is_org_approved(organization_id)
  );

DROP POLICY IF EXISTS "donation_camps_owner_or_admin_update" ON public.donation_camps;
CREATE POLICY "donation_camps_owner_or_admin_update" ON public.donation_camps
  FOR UPDATE
  USING (
    public.is_super_admin()
    OR (public.is_org_owner(organization_id) AND public.is_active_user())
  )
  WITH CHECK (
    public.is_super_admin()
    OR (public.is_org_owner(organization_id) AND public.is_active_user())
  );

-- camp_registrations select, insert & update
DROP POLICY IF EXISTS "camp_registrations_select" ON public.camp_registrations;
CREATE POLICY "camp_registrations_select" ON public.camp_registrations
  FOR SELECT
  USING (
    auth.uid() = user_id
    OR public.is_super_admin()
    OR public.is_camp_org_owner(camp_id)
  );

DROP POLICY IF EXISTS "camp_registrations_user_insert" ON public.camp_registrations;
CREATE POLICY "camp_registrations_user_insert" ON public.camp_registrations
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND public.is_active_user()
    AND public.is_camp_open_for_registration(camp_id)
  );

DROP POLICY IF EXISTS "camp_registrations_update" ON public.camp_registrations;
CREATE POLICY "camp_registrations_update" ON public.camp_registrations
  FOR UPDATE
  USING (
    public.is_super_admin()
    OR (
      public.is_active_user()
      AND (auth.uid() = user_id OR public.is_camp_org_owner(camp_id))
    )
  )
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_active_user()
      AND (
        public.is_camp_org_owner(camp_id)
        OR (auth.uid() = user_id AND status IN ('registered', 'cancelled'))
      )
    )
  );

-- notifications admin insert (works without SUPABASE_SERVICE_ROLE_KEY)
DROP POLICY IF EXISTS "notifications_admin_insert" ON public.notifications;
CREATE POLICY "notifications_admin_insert" ON public.notifications
  FOR INSERT
  WITH CHECK (public.is_super_admin());

-- ============================================================================
-- 5. SAFE PUBLIC & DASHBOARD DATA RPCs (Avoids blocked organization joins)
-- ============================================================================

-- Update list_public_camps with optional p_city filter
DROP FUNCTION IF EXISTS public.list_public_camps(TEXT, TEXT, DATE);
DROP FUNCTION IF EXISTS public.list_public_camps(TEXT, TEXT, TEXT, DATE);
CREATE OR REPLACE FUNCTION public.list_public_camps(
  p_state TEXT DEFAULT 'Meghalaya',
  p_district TEXT DEFAULT NULL,
  p_from_date DATE DEFAULT NULL,
  p_city TEXT DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  organization_id UUID,
  organization_name TEXT,
  organization_type TEXT,
  event_name TEXT,
  event_date DATE,
  start_time TIME,
  end_time TIME,
  venue TEXT,
  state TEXT,
  district TEXT,
  city TEXT,
  address TEXT,
  landmark TEXT,
  postal_code TEXT,
  description TEXT,
  registration_requirements TEXT,
  contact_info TEXT,
  max_slots INTEGER,
  registered_count BIGINT,
  registration_deadline TIMESTAMPTZ,
  status TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.id,
    c.organization_id,
    o.name AS organization_name,
    o.organization_type,
    c.event_name,
    c.event_date,
    c.start_time,
    c.end_time,
    c.venue,
    c.state,
    c.district,
    c.city,
    c.address,
    c.landmark,
    c.postal_code,
    c.description,
    c.registration_requirements,
    c.contact_info,
    c.max_slots,
    (SELECT COUNT(*) FROM public.camp_registrations cr WHERE cr.camp_id = c.id AND cr.status <> 'cancelled') AS registered_count,
    c.registration_deadline,
    c.status
  FROM public.donation_camps c
  JOIN public.organizations o ON o.id = c.organization_id
  JOIN public.profiles p ON p.id = o.owner_user_id
  WHERE o.verification_status = 'approved'
    AND p.account_status = 'active'
    AND c.status IN ('upcoming', 'ongoing')
    AND (p_state IS NULL OR p_state = '' OR c.state = p_state)
    AND (p_district IS NULL OR p_district = '' OR c.district = p_district)
    AND (p_city IS NULL OR p_city = '' OR LOWER(c.city) = LOWER(p_city))
    AND (p_from_date IS NULL OR c.event_date >= p_from_date)
  ORDER BY c.event_date ASC, c.start_time ASC;
$$;

-- Single public camp with accurate registered_count (works for completed/past approved camps too)
CREATE OR REPLACE FUNCTION public.get_public_camp(p_camp_id UUID)
RETURNS TABLE (
  id UUID,
  organization_id UUID,
  organization_name TEXT,
  organization_type TEXT,
  event_name TEXT,
  event_date DATE,
  start_time TIME,
  end_time TIME,
  venue TEXT,
  state TEXT,
  district TEXT,
  city TEXT,
  address TEXT,
  landmark TEXT,
  postal_code TEXT,
  description TEXT,
  registration_requirements TEXT,
  contact_info TEXT,
  max_slots INTEGER,
  registered_count BIGINT,
  registration_deadline TIMESTAMPTZ,
  status TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.id,
    c.organization_id,
    o.name AS organization_name,
    o.organization_type,
    c.event_name,
    c.event_date,
    c.start_time,
    c.end_time,
    c.venue,
    c.state,
    c.district,
    c.city,
    c.address,
    c.landmark,
    c.postal_code,
    c.description,
    c.registration_requirements,
    c.contact_info,
    c.max_slots,
    (SELECT COUNT(*) FROM public.camp_registrations cr WHERE cr.camp_id = c.id AND cr.status <> 'cancelled') AS registered_count,
    c.registration_deadline,
    c.status
  FROM public.donation_camps c
  JOIN public.organizations o ON o.id = c.organization_id
  JOIN public.profiles p ON p.id = o.owner_user_id
  WHERE c.id = p_camp_id
    AND o.verification_status = 'approved'
    AND p.account_status = 'active'
  LIMIT 1;
$$;

-- Active organization blood requirements (replaces blocked PostgREST join)
CREATE OR REPLACE FUNCTION public.list_public_org_requirements(
  p_state TEXT DEFAULT 'Meghalaya',
  p_district TEXT DEFAULT NULL,
  p_blood_group TEXT DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  organization_id UUID,
  organization_name TEXT,
  organization_type TEXT,
  blood_group TEXT,
  units_required INTEGER,
  units_fulfilled INTEGER,
  facility_name TEXT,
  state TEXT,
  district TEXT,
  city TEXT,
  required_date DATE,
  urgency TEXT,
  contact_instructions TEXT,
  status TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    r.id,
    r.organization_id,
    o.name AS organization_name,
    o.organization_type,
    r.blood_group,
    r.units_required,
    r.units_fulfilled,
    r.facility_name,
    r.state,
    r.district,
    r.city,
    r.required_date,
    r.urgency,
    r.contact_instructions,
    r.status,
    r.created_at
  FROM public.organization_requests r
  JOIN public.organizations o ON o.id = r.organization_id
  JOIN public.profiles p ON p.id = o.owner_user_id
  WHERE o.verification_status = 'approved'
    AND p.account_status = 'active'
    AND r.status IN ('active', 'partially_fulfilled')
    AND (p_state IS NULL OR p_state = '' OR r.state = p_state)
    AND (p_district IS NULL OR p_district = '' OR r.district = p_district)
    AND (p_blood_group IS NULL OR p_blood_group = '' OR r.blood_group = p_blood_group)
  ORDER BY r.required_date ASC, r.created_at DESC
  LIMIT 100;
$$;

-- Authenticated user's own organization appointments with org metadata
CREATE OR REPLACE FUNCTION public.get_my_org_appointments()
RETURNS TABLE (
  id UUID,
  organization_id UUID,
  organization_name TEXT,
  organization_type TEXT,
  organization_city TEXT,
  organization_district TEXT,
  preferred_date DATE,
  preferred_slot TEXT,
  visit_type TEXT,
  status TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    a.id,
    a.organization_id,
    o.name AS organization_name,
    o.organization_type,
    o.city AS organization_city,
    o.district AS organization_district,
    a.preferred_date,
    a.preferred_slot,
    a.visit_type,
    a.status,
    a.notes,
    a.created_at
  FROM public.organization_appointments a
  JOIN public.organizations o ON o.id = a.organization_id
  WHERE a.donor_user_id = auth.uid()
  ORDER BY a.created_at DESC;
$$;

-- Authenticated user's own camp registrations with camp & org metadata
CREATE OR REPLACE FUNCTION public.get_my_camp_registrations()
RETURNS TABLE (
  id UUID,
  camp_id UUID,
  status TEXT,
  notes TEXT,
  registered_at TIMESTAMPTZ,
  event_name TEXT,
  event_date DATE,
  start_time TIME,
  end_time TIME,
  venue TEXT,
  district TEXT,
  city TEXT,
  address TEXT,
  organization_name TEXT,
  organization_type TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    cr.id,
    cr.camp_id,
    cr.status,
    cr.notes,
    cr.registered_at,
    c.event_name,
    c.event_date,
    c.start_time,
    c.end_time,
    c.venue,
    c.district,
    c.city,
    c.address,
    o.name AS organization_name,
    o.organization_type
  FROM public.camp_registrations cr
  JOIN public.donation_camps c ON c.id = cr.camp_id
  JOIN public.organizations o ON o.id = c.organization_id
  WHERE cr.user_id = auth.uid()
  ORDER BY cr.registered_at DESC;
$$;

-- Authenticated user's own donation records with facility/camp metadata
CREATE OR REPLACE FUNCTION public.get_my_donations_enriched()
RETURNS TABLE (
  id UUID,
  donor_user_id UUID,
  pathway TEXT,
  request_id UUID,
  organization_id UUID,
  camp_id UUID,
  blood_group TEXT,
  units INTEGER,
  donation_date DATE,
  facility_name TEXT,
  verification_status TEXT,
  thank_you_message TEXT,
  thank_you_sent_at TIMESTAMPTZ,
  organization_name TEXT,
  camp_event_name TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    d.id,
    d.donor_user_id,
    d.pathway,
    d.request_id,
    d.organization_id,
    d.camp_id,
    d.blood_group,
    d.units,
    d.donation_date,
    d.facility_name,
    d.verification_status,
    d.thank_you_message,
    d.thank_you_sent_at,
    o.name AS organization_name,
    c.event_name AS camp_event_name,
    d.created_at
  FROM public.donations d
  LEFT JOIN public.organizations o ON o.id = d.organization_id
  LEFT JOIN public.donation_camps c ON c.id = d.camp_id
  WHERE d.donor_user_id = auth.uid()
  ORDER BY d.donation_date DESC, d.created_at DESC;
$$;

-- Requester-authorized donor summaries for their own blood requests (never exposes phone/email)
CREATE OR REPLACE FUNCTION public.get_requester_responses_enriched(p_request_id UUID DEFAULT NULL)
RETURNS TABLE (
  response_id UUID,
  request_id UUID,
  donor_user_id UUID,
  status TEXT,
  message TEXT,
  share_contact_consent BOOLEAN,
  created_at TIMESTAMPTZ,
  donor_display_name TEXT,
  donor_blood_group TEXT,
  donor_city TEXT,
  donor_district TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    rr.id AS response_id,
    rr.request_id,
    rr.donor_user_id,
    rr.status,
    rr.message,
    rr.share_contact_consent,
    rr.created_at,
    COALESCE(dp.display_name, p.display_name) AS donor_display_name,
    dp.blood_group AS donor_blood_group,
    COALESCE(dp.city, p.city) AS donor_city,
    COALESCE(dp.district, p.district) AS donor_district
  FROM public.request_responses rr
  JOIN public.blood_requests br ON br.id = rr.request_id
  JOIN public.profiles p ON p.id = rr.donor_user_id
  LEFT JOIN public.donor_profiles dp ON dp.user_id = rr.donor_user_id
  WHERE (br.requester_id = auth.uid() OR public.is_super_admin())
    AND (p_request_id IS NULL OR rr.request_id = p_request_id)
  ORDER BY rr.created_at DESC;
$$;

-- Organization-owner-authorized appointments & camp registrations with safe donor display metadata
CREATE OR REPLACE FUNCTION public.get_org_appointments_enriched(p_organization_id UUID)
RETURNS TABLE (
  id UUID,
  organization_id UUID,
  donor_user_id UUID,
  preferred_date DATE,
  preferred_slot TEXT,
  visit_type TEXT,
  status TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ,
  donor_display_name TEXT,
  donor_blood_group TEXT,
  donor_city TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    a.id,
    a.organization_id,
    a.donor_user_id,
    a.preferred_date,
    a.preferred_slot,
    a.visit_type,
    a.status,
    a.notes,
    a.created_at,
    COALESCE(dp.display_name, p.display_name) AS donor_display_name,
    dp.blood_group AS donor_blood_group,
    COALESCE(dp.city, p.city) AS donor_city
  FROM public.organization_appointments a
  JOIN public.organizations o ON o.id = a.organization_id
  JOIN public.profiles p ON p.id = a.donor_user_id
  LEFT JOIN public.donor_profiles dp ON dp.user_id = a.donor_user_id
  WHERE a.organization_id = p_organization_id
    AND (o.owner_user_id = auth.uid() OR public.is_super_admin())
  ORDER BY a.created_at DESC
  LIMIT 100;
$$;

CREATE OR REPLACE FUNCTION public.get_org_camp_registrations_enriched(p_organization_id UUID)
RETURNS TABLE (
  id UUID,
  camp_id UUID,
  user_id UUID,
  status TEXT,
  notes TEXT,
  registered_at TIMESTAMPTZ,
  event_name TEXT,
  donor_display_name TEXT,
  donor_blood_group TEXT,
  donor_city TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    cr.id,
    cr.camp_id,
    cr.user_id,
    cr.status,
    cr.notes,
    cr.registered_at,
    c.event_name,
    COALESCE(dp.display_name, p.display_name) AS donor_display_name,
    dp.blood_group AS donor_blood_group,
    COALESCE(dp.city, p.city) AS donor_city
  FROM public.camp_registrations cr
  JOIN public.donation_camps c ON c.id = cr.camp_id
  JOIN public.organizations o ON o.id = c.organization_id
  JOIN public.profiles p ON p.id = cr.user_id
  LEFT JOIN public.donor_profiles dp ON dp.user_id = cr.user_id
  WHERE o.id = p_organization_id
    AND (o.owner_user_id = auth.uid() OR public.is_super_admin())
  ORDER BY cr.registered_at DESC
  LIMIT 200;
$$;

GRANT EXECUTE ON FUNCTION public.list_public_camps(TEXT, TEXT, DATE, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_camp(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_public_org_requirements(TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_org_appointments() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_camp_registrations() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_donations_enriched() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_requester_responses_enriched(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_org_appointments_enriched(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_org_camp_registrations_enriched(UUID) TO authenticated;

-- ============================================================================
-- 6. ATOMIC CAMP REGISTRATION RPC (Fixes deadline, slot race & donation_recorded guard)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.register_for_camp_atomic(
  p_camp_id UUID,
  p_action TEXT DEFAULT 'register',
  p_notes TEXT DEFAULT NULL
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_camp RECORD;
  v_existing RECORD;
  v_active_count INTEGER;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_user() THEN
    RAISE EXCEPTION 'Active authentication required';
  END IF;

  SELECT c.*, o.verification_status, o.name AS organization_name, o.owner_user_id AS org_owner_id, p.account_status AS org_owner_status
  INTO v_camp
  FROM public.donation_camps c
  JOIN public.organizations o ON o.id = c.organization_id
  JOIN public.profiles p ON p.id = o.owner_user_id
  WHERE c.id = p_camp_id
  FOR UPDATE OF c;

  IF v_camp IS NULL OR v_camp.verification_status <> 'approved' OR v_camp.org_owner_status <> 'active' THEN
    RAISE EXCEPTION 'Donation camp not found or not open';
  END IF;

  SELECT * INTO v_existing
  FROM public.camp_registrations
  WHERE camp_id = p_camp_id AND user_id = v_uid
  FOR UPDATE;

  IF p_action = 'cancel' THEN
    IF v_existing IS NULL THEN
      RAISE EXCEPTION 'No camp registration found to cancel';
    END IF;
    IF v_existing.status IN ('attended', 'donation_recorded') THEN
      RAISE EXCEPTION 'Completed or attended camp registrations cannot be cancelled';
    END IF;
    UPDATE public.camp_registrations
    SET status = 'cancelled'
    WHERE id = v_existing.id;
    RETURN 'cancelled';
  END IF;

  IF v_camp.status NOT IN ('upcoming', 'ongoing') THEN
    RAISE EXCEPTION 'This camp is not open for registration';
  END IF;

  IF v_camp.event_date < CURRENT_DATE THEN
    RAISE EXCEPTION 'This camp event date has already passed';
  END IF;

  IF v_camp.registration_deadline IS NOT NULL AND v_camp.registration_deadline <= NOW() THEN
    RAISE EXCEPTION 'The registration deadline for this camp has passed';
  END IF;

  IF v_existing IS NOT NULL AND v_existing.status <> 'cancelled' THEN
    RAISE EXCEPTION 'You are already registered for this camp';
  END IF;

  IF v_camp.max_slots IS NOT NULL THEN
    SELECT COUNT(*) INTO v_active_count
    FROM public.camp_registrations
    WHERE camp_id = p_camp_id AND status <> 'cancelled';

    IF v_active_count >= v_camp.max_slots THEN
      RAISE EXCEPTION 'All configured registration slots are full';
    END IF;
  END IF;

  IF v_existing IS NOT NULL THEN
    UPDATE public.camp_registrations
    SET status = 'registered',
        notes = NULLIF(TRIM(p_notes), ''),
        registered_at = NOW()
    WHERE id = v_existing.id;
  ELSE
    INSERT INTO public.camp_registrations (camp_id, user_id, notes)
    VALUES (p_camp_id, v_uid, NULLIF(TRIM(p_notes), ''));
  END IF;

  INSERT INTO public.notifications (user_id, type, title, body, link_url)
  VALUES (
    v_uid,
    'camp_registration_confirmed',
    'Camp registration confirmed: ' || v_camp.event_name,
    'Registered with ' || v_camp.organization_name || ' on ' || v_camp.event_date::TEXT || ' at ' || v_camp.venue || '.',
    '/dashboard/camps'
  );

  RETURN 'registered';
END;
$$;

GRANT EXECUTE ON FUNCTION public.register_for_camp_atomic(UUID, TEXT, TEXT) TO authenticated;

-- ============================================================================
-- 7. HARDEN reveal_authorized_contact (Fixes closed-request leak, donor active check & org_appointment)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.reveal_authorized_contact(
  p_context_type TEXT,
  p_context_id UUID,
  p_channel TEXT
)
RETURNS TABLE (
  phone TEXT,
  display_name TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_viewer UUID := auth.uid();
  v_recent_count INTEGER;
  v_target_user_id UUID;
  v_phone TEXT;
  v_display_name TEXT;
BEGIN
  IF v_viewer IS NULL OR NOT public.is_active_user() THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_channel NOT IN ('phone', 'whatsapp') THEN
    RAISE EXCEPTION 'Invalid channel';
  END IF;

  SELECT COUNT(*) INTO v_recent_count
  FROM public.contact_access_logs
  WHERE viewer_user_id = v_viewer
    AND created_at > NOW() - INTERVAL '1 hour';

  IF v_recent_count >= 30 THEN
    RAISE EXCEPTION 'Rate limit exceeded for contact requests. Please try again later.';
  END IF;

  IF p_context_type = 'donor_profile' THEN
    SELECT p.id, p.phone, dp.display_name
    INTO v_target_user_id, v_phone, v_display_name
    FROM public.donor_profiles dp
    JOIN public.profiles p ON p.id = dp.user_id
    WHERE dp.id = p_context_id
      AND p.account_status = 'active'
      AND dp.public_listing_consent = TRUE
      AND dp.contact_sharing_consent = TRUE
      AND dp.availability <> 'hidden';

    IF v_target_user_id IS NULL THEN
      RAISE EXCEPTION 'Donor has not enabled direct contact sharing';
    END IF;

  ELSIF p_context_type = 'blood_request' THEN
    SELECT br.requester_id, br.contact_number, p.display_name
    INTO v_target_user_id, v_phone, v_display_name
    FROM public.blood_requests br
    JOIN public.profiles p ON p.id = br.requester_id
    WHERE br.id = p_context_id
      AND p.account_status = 'active'
      AND (
        br.requester_id = v_viewer
        OR public.is_super_admin()
        OR (
          br.status IN ('active', 'partially_fulfilled')
          AND EXISTS (
            SELECT 1 FROM public.request_responses rr
            WHERE rr.request_id = br.id
              AND rr.donor_user_id = v_viewer
              AND rr.status IN ('interested', 'accepted', 'completed')
          )
        )
      );

    IF v_target_user_id IS NULL THEN
      RAISE EXCEPTION 'Express interest in an active blood request before accessing coordinator contact details';
    END IF;

  ELSIF p_context_type = 'request_response' THEN
    SELECT rr.donor_user_id, p.phone, p.display_name
    INTO v_target_user_id, v_phone, v_display_name
    FROM public.request_responses rr
    JOIN public.blood_requests br ON br.id = rr.request_id
    JOIN public.profiles p ON p.id = rr.donor_user_id
    WHERE rr.id = p_context_id
      AND (br.requester_id = v_viewer OR public.is_super_admin())
      AND p.account_status = 'active'
      AND rr.share_contact_consent = TRUE
      AND rr.status IN ('interested', 'accepted', 'completed');

    IF v_target_user_id IS NULL THEN
      RAISE EXCEPTION 'Donor contact sharing is not enabled for this response';
    END IF;

  ELSIF p_context_type = 'organization_appointment' THEN
    SELECT a.donor_user_id, p.phone, COALESCE(dp.display_name, p.display_name)
    INTO v_target_user_id, v_phone, v_display_name
    FROM public.organization_appointments a
    JOIN public.organizations o ON o.id = a.organization_id
    JOIN public.profiles p ON p.id = a.donor_user_id
    LEFT JOIN public.donor_profiles dp ON dp.user_id = a.donor_user_id
    WHERE a.id = p_context_id
      AND (o.owner_user_id = v_viewer OR public.is_super_admin())
      AND o.verification_status = 'approved'
      AND p.account_status = 'active'
      AND a.status IN ('pending', 'confirmed', 'completed');

    IF v_target_user_id IS NULL THEN
      RAISE EXCEPTION 'Authorized organization access required for donor appointment contact';
    END IF;

  ELSE
    RAISE EXCEPTION 'Unsupported contact context';
  END IF;

  IF v_phone IS NULL OR TRIM(v_phone) = '' THEN
    RAISE EXCEPTION 'No phone number has been provided on this profile';
  END IF;

  INSERT INTO public.contact_access_logs (viewer_user_id, target_user_id, context_type, context_id, channel)
  VALUES (v_viewer, v_target_user_id, p_context_type, p_context_id, p_channel);

  RETURN QUERY SELECT v_phone, v_display_name;
END;
$$;

GRANT EXECUTE ON FUNCTION public.reveal_authorized_contact(TEXT, UUID, TEXT) TO authenticated;

-- ============================================================================
-- 8. HARDEN record_donation_event RPC (No O+ fabrication, cross-org check, no double-count)
-- ============================================================================
DROP FUNCTION IF EXISTS public.record_donation_event(TEXT, UUID, UUID, UUID, UUID, UUID, INTEGER, DATE, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.record_donation_event(TEXT, UUID, UUID, UUID, UUID, UUID, INTEGER, DATE, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.record_donation_event(
  p_action TEXT, -- 'recipient_confirm' | 'donor_confirm' | 'org_verify' | 'dispute' | 'admin_resolve'
  p_donation_id UUID DEFAULT NULL,
  p_request_id UUID DEFAULT NULL,
  p_donor_user_id UUID DEFAULT NULL,
  p_organization_id UUID DEFAULT NULL,
  p_camp_id UUID DEFAULT NULL,
  p_units INTEGER DEFAULT 1,
  p_donation_date DATE DEFAULT CURRENT_DATE,
  p_thank_you_message TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_resolved_status TEXT DEFAULT NULL,
  p_blood_group TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_donation RECORD;
  v_req RECORD;
  v_org RECORD;
  v_new_id UUID;
  v_blood_group TEXT;
  v_facility TEXT;
  v_pathway TEXT;
  v_new_status TEXT;
  v_contrib_type TEXT;
  v_units INTEGER := GREATEST(1, LEAST(COALESCE(p_units, 1), 5));
  v_notify_user UUID;
BEGIN
  IF v_actor IS NULL OR NOT public.is_active_user() THEN
    RAISE EXCEPTION 'Active authentication required';
  END IF;

  IF p_action = 'recipient_confirm' THEN
    IF p_request_id IS NULL OR p_donor_user_id IS NULL THEN
      RAISE EXCEPTION 'Request ID and donor ID are required';
    END IF;

    SELECT * INTO v_req FROM public.blood_requests WHERE id = p_request_id FOR UPDATE;
    IF v_req IS NULL OR v_req.requester_id <> v_actor THEN
      RAISE EXCEPTION 'Only the blood request creator can confirm a received donation';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.request_responses
      WHERE request_id = p_request_id AND donor_user_id = p_donor_user_id AND status <> 'withdrawn'
    ) THEN
      RAISE EXCEPTION 'Selected donor is not connected to this request';
    END IF;

    SELECT * INTO v_donation FROM public.donations
    WHERE request_id = p_request_id AND donor_user_id = p_donor_user_id
    FOR UPDATE
    LIMIT 1;

    IF v_donation IS NOT NULL AND v_donation.verification_status <> 'donor_reported' THEN
      RAISE EXCEPTION 'Donation from this donor has already been confirmed or is under review';
    END IF;

    IF v_donation IS NULL THEN
      INSERT INTO public.donations (
        donor_user_id, pathway, request_id, recipient_user_id,
        blood_group, units, donation_date, facility_name,
        verification_status, thank_you_message, thank_you_sent_at
      ) VALUES (
        p_donor_user_id, 'individual', p_request_id, v_actor,
        v_req.blood_group, v_units, p_donation_date, v_req.hospital_name,
        'recipient_reported', NULLIF(TRIM(p_thank_you_message), ''),
        CASE WHEN NULLIF(TRIM(p_thank_you_message), '') IS NOT NULL THEN NOW() ELSE NULL END
      ) RETURNING id INTO v_new_id;
      v_new_status := 'recipient_reported';
    ELSE
      v_new_id := v_donation.id;
      v_new_status := 'both_confirmed';
      v_units := GREATEST(1, LEAST(COALESCE(p_units, v_donation.units, 1), 5));
      UPDATE public.donations
      SET verification_status = v_new_status,
          units = v_units,
          thank_you_message = COALESCE(NULLIF(TRIM(p_thank_you_message), ''), thank_you_message),
          thank_you_sent_at = CASE WHEN NULLIF(TRIM(p_thank_you_message), '') IS NOT NULL THEN NOW() ELSE thank_you_sent_at END
      WHERE id = v_new_id;
    END IF;

    INSERT INTO public.donation_confirmations (donation_id, actor_user_id, actor_role, confirmation_type, notes)
    VALUES (v_new_id, v_actor, 'recipient', 'confirmed', p_notes);

    UPDATE public.request_responses
    SET status = 'completed'
    WHERE request_id = p_request_id AND donor_user_id = p_donor_user_id;

    UPDATE public.blood_requests
    SET units_fulfilled = LEAST(units_required, units_fulfilled + v_units),
        status = CASE
          WHEN units_fulfilled + v_units >= units_required THEN 'fulfilled'
          ELSE 'partially_fulfilled'
        END
    WHERE id = p_request_id;

    INSERT INTO public.donation_history (donation_id, donor_user_id, contribution_type, donation_date, verification_status, is_verified_by_org)
    VALUES (v_new_id, p_donor_user_id, 'individual', p_donation_date, v_new_status, FALSE)
    ON CONFLICT (donation_id) DO UPDATE
      SET verification_status = EXCLUDED.verification_status;

    INSERT INTO public.notifications (user_id, type, title, body, link_url)
    VALUES (
      p_donor_user_id,
      'donation_confirmed',
      'Donation confirmed by recipient',
      COALESCE(NULLIF(TRIM(p_thank_you_message), ''), 'The recipient confirmed receiving blood from you. Thank you for being someone''s HERO.'),
      '/dashboard/appreciation'
    );

    RETURN v_new_id;

  ELSIF p_action = 'donor_confirm' THEN
    IF p_request_id IS NULL THEN
      RAISE EXCEPTION 'Request ID is required';
    END IF;

    SELECT * INTO v_req FROM public.blood_requests WHERE id = p_request_id;
    IF v_req IS NULL THEN
      RAISE EXCEPTION 'Blood request not found';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.request_responses
      WHERE request_id = p_request_id AND donor_user_id = v_actor AND status <> 'withdrawn'
    ) THEN
      RAISE EXCEPTION 'You must respond to this request before confirming donation';
    END IF;

    SELECT * INTO v_donation FROM public.donations
    WHERE request_id = p_request_id AND donor_user_id = v_actor
    FOR UPDATE
    LIMIT 1;

    IF v_donation IS NOT NULL AND v_donation.verification_status <> 'recipient_reported' THEN
      RAISE EXCEPTION 'You have already submitted or finalized confirmation for this request';
    END IF;

    IF v_donation IS NULL THEN
      INSERT INTO public.donations (
        donor_user_id, pathway, request_id, recipient_user_id,
        blood_group, units, donation_date, facility_name, verification_status
      ) VALUES (
        v_actor, 'individual', p_request_id, v_req.requester_id,
        v_req.blood_group, v_units, p_donation_date, v_req.hospital_name, 'donor_reported'
      ) RETURNING id INTO v_new_id;
      v_new_status := 'donor_reported';
    ELSE
      v_new_id := v_donation.id;
      v_new_status := 'both_confirmed';
      UPDATE public.donations SET verification_status = v_new_status WHERE id = v_new_id;
    END IF;

    INSERT INTO public.donation_confirmations (donation_id, actor_user_id, actor_role, confirmation_type, notes)
    VALUES (v_new_id, v_actor, 'donor', 'confirmed', p_notes);

    INSERT INTO public.donation_history (donation_id, donor_user_id, contribution_type, donation_date, verification_status, is_verified_by_org)
    VALUES (v_new_id, v_actor, 'individual', p_donation_date, v_new_status, FALSE)
    ON CONFLICT (donation_id) DO UPDATE SET verification_status = EXCLUDED.verification_status;

    INSERT INTO public.notifications (user_id, type, title, body, link_url)
    VALUES (
      v_req.requester_id,
      'donor_reported_donation',
      'Donor reported a completed donation',
      'A donor reported donating for your blood request. Please confirm or dispute in My Requests.',
      '/dashboard/requests'
    );

    RETURN v_new_id;

  ELSIF p_action = 'org_verify' THEN
    IF p_donor_user_id IS NULL THEN
      RAISE EXCEPTION 'Donor user ID is required';
    END IF;

    SELECT o.* INTO v_org
    FROM public.organizations o
    JOIN public.profiles p ON p.id = o.owner_user_id
    WHERE o.id = p_organization_id
      AND o.owner_user_id = v_actor
      AND o.verification_status = 'approved'
      AND p.account_status = 'active';
    IF v_org IS NULL THEN
      RAISE EXCEPTION 'Only approved active organizations can record verified facility donations';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_donor_user_id AND account_status = 'active') THEN
      RAISE EXCEPTION 'Active donor profile not found for this user ID';
    END IF;

    IF p_camp_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.donation_camps
      WHERE id = p_camp_id AND organization_id = p_organization_id
    ) THEN
      RAISE EXCEPTION 'Donation camp does not belong to your organization';
    END IF;

    SELECT blood_group INTO v_blood_group FROM public.donor_profiles WHERE user_id = p_donor_user_id;
    IF v_blood_group IS NULL AND p_blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') THEN
      v_blood_group := p_blood_group;
    END IF;

    IF v_blood_group IS NULL THEN
      RAISE EXCEPTION 'Donor blood group could not be determined. Ask the donor to complete their donor profile or supply the verified blood group.';
    END IF;

    v_pathway := CASE WHEN p_camp_id IS NOT NULL THEN 'camp' ELSE 'organization' END;
    v_contrib_type := CASE WHEN p_camp_id IS NOT NULL THEN 'camp' ELSE 'hospital' END;
    v_facility := v_org.name;

    INSERT INTO public.donations (
      donor_user_id, pathway, organization_id, camp_id,
      blood_group, units, donation_date, facility_name, verification_status
    ) VALUES (
      p_donor_user_id, v_pathway, p_organization_id, p_camp_id,
      v_blood_group, v_units, p_donation_date, v_facility, 'organization_verified'
    ) RETURNING id INTO v_new_id;

    INSERT INTO public.donation_confirmations (donation_id, actor_user_id, actor_role, confirmation_type, notes)
    VALUES (v_new_id, v_actor, 'organization', 'verified', p_notes);

    INSERT INTO public.donation_history (donation_id, donor_user_id, contribution_type, donation_date, verification_status, is_verified_by_org)
    VALUES (v_new_id, p_donor_user_id, v_contrib_type, p_donation_date, 'organization_verified', TRUE);

    UPDATE public.donor_profiles
    SET last_donation_date = GREATEST(COALESCE(last_donation_date, p_donation_date), p_donation_date)
    WHERE user_id = p_donor_user_id;

    IF p_camp_id IS NOT NULL THEN
      UPDATE public.camp_registrations
      SET status = 'donation_recorded'
      WHERE camp_id = p_camp_id AND user_id = p_donor_user_id;
    END IF;

    INSERT INTO public.notifications (user_id, type, title, body, link_url)
    VALUES (
      p_donor_user_id,
      'organization_donation_verified',
      'Facility donation recorded & verified',
      v_org.name || ' recorded your completed blood donation on ' || p_donation_date::TEXT || '.',
      '/dashboard/donations'
    );

    RETURN v_new_id;

  ELSIF p_action = 'dispute' THEN
    SELECT * INTO v_donation FROM public.donations WHERE id = p_donation_id FOR UPDATE;
    IF v_donation IS NULL THEN
      RAISE EXCEPTION 'Donation record not found';
    END IF;
    IF v_actor <> v_donation.donor_user_id AND v_actor <> v_donation.recipient_user_id THEN
      RAISE EXCEPTION 'Not authorized to dispute this donation record';
    END IF;
    IF v_donation.verification_status = 'disputed' THEN
      RAISE EXCEPTION 'This donation record is already marked as disputed';
    END IF;

    UPDATE public.donations SET verification_status = 'disputed' WHERE id = p_donation_id;
    UPDATE public.donation_history SET verification_status = 'disputed' WHERE donation_id = p_donation_id;

    INSERT INTO public.donation_confirmations (donation_id, actor_user_id, actor_role, confirmation_type, notes)
    VALUES (
      p_donation_id,
      v_actor,
      CASE WHEN v_actor = v_donation.donor_user_id THEN 'donor' ELSE 'recipient' END,
      'disputed',
      p_notes
    );

    v_notify_user := CASE
      WHEN v_actor = v_donation.donor_user_id THEN v_donation.recipient_user_id
      ELSE v_donation.donor_user_id
    END;

    IF v_notify_user IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, type, title, body, link_url)
      VALUES (
        v_notify_user,
        'donation_disputed',
        'Donation confirmation disputed',
        'A donation record from ' || v_donation.donation_date::TEXT || ' was flagged for admin review.',
        '/dashboard/donations'
      );
    END IF;

    RETURN p_donation_id;

  ELSIF p_action = 'admin_resolve' THEN
    IF NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Admin authorization required';
    END IF;
    IF p_donation_id IS NULL THEN
      RAISE EXCEPTION 'Donation ID is required';
    END IF;

    SELECT * INTO v_donation FROM public.donations WHERE id = p_donation_id FOR UPDATE;
    IF v_donation IS NULL THEN
      RAISE EXCEPTION 'Donation record not found';
    END IF;

    v_new_status := COALESCE(NULLIF(TRIM(p_resolved_status), ''), 'admin_reviewed');
    IF v_new_status NOT IN ('recipient_reported', 'donor_reported', 'both_confirmed', 'organization_verified', 'disputed', 'admin_reviewed') THEN
      RAISE EXCEPTION 'Invalid resolved donation verification status';
    END IF;

    UPDATE public.donations SET verification_status = v_new_status WHERE id = p_donation_id;
    UPDATE public.donation_history SET verification_status = v_new_status WHERE donation_id = p_donation_id;

    INSERT INTO public.donation_confirmations (donation_id, actor_user_id, actor_role, confirmation_type, notes)
    VALUES (p_donation_id, v_actor, 'admin', 'admin_resolved', p_notes);

    INSERT INTO public.admin_audit_logs (admin_user_id, action, target_type, target_id, details)
    VALUES (v_actor, 'resolve_donation', 'donation', p_donation_id, jsonb_build_object('status', v_new_status, 'notes', p_notes));

    RETURN p_donation_id;

  ELSE
    RAISE EXCEPTION 'Unsupported donation action';
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_donation_event(TEXT, UUID, UUID, UUID, UUID, UUID, INTEGER, DATE, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- ============================================================================
-- 9. SELF-DEACTIVATION CLEANUP RPC (Fallback when service role key is absent)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.deactivate_own_account()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_org_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  PERFORM set_config('hero.allow_self_deactivate', 'true', TRUE);

  UPDATE public.donor_profiles
  SET availability = 'hidden',
      public_listing_consent = FALSE,
      contact_sharing_consent = FALSE
  WHERE user_id = v_uid;

  UPDATE public.blood_requests
  SET status = 'cancelled'
  WHERE requester_id = v_uid
    AND status IN ('active', 'partially_fulfilled');

  UPDATE public.request_responses
  SET status = 'withdrawn',
      share_contact_consent = FALSE
  WHERE donor_user_id = v_uid
    AND status IN ('interested', 'accepted');

  UPDATE public.organization_appointments
  SET status = 'cancelled'
  WHERE donor_user_id = v_uid
    AND status IN ('pending', 'confirmed');

  UPDATE public.camp_registrations
  SET status = 'cancelled'
  WHERE user_id = v_uid
    AND status = 'registered';

  SELECT id INTO v_org_id FROM public.organizations WHERE owner_user_id = v_uid;
  IF v_org_id IS NOT NULL THEN
    UPDATE public.organizations
    SET accepting_voluntary_donors = FALSE,
        donation_status = 'closed'
    WHERE id = v_org_id;

    UPDATE public.organization_requests
    SET status = 'cancelled'
    WHERE organization_id = v_org_id
      AND status IN ('active', 'partially_fulfilled');

    UPDATE public.donation_camps
    SET status = 'cancelled'
    WHERE organization_id = v_org_id
      AND status IN ('upcoming', 'ongoing');
  END IF;

  UPDATE public.profiles
  SET account_status = 'suspended'
  WHERE id = v_uid;
END;
$$;

GRANT EXECUTE ON FUNCTION public.deactivate_own_account() TO authenticated;

-- ============================================================================
-- 10. ENRICHED FACILITY DONATION RECORDS RPC & NOTIFICATION TRIGGERS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_org_donations_enriched(p_organization_id UUID)
RETURNS TABLE (
  id UUID,
  donor_user_id UUID,
  pathway TEXT,
  organization_id UUID,
  camp_id UUID,
  blood_group TEXT,
  units INTEGER,
  donation_date DATE,
  facility_name TEXT,
  verification_status TEXT,
  donor_display_name TEXT,
  camp_event_name TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    d.id,
    d.donor_user_id,
    d.pathway,
    d.organization_id,
    d.camp_id,
    d.blood_group,
    d.units,
    d.donation_date,
    d.facility_name,
    d.verification_status,
    COALESCE(dp.display_name, p.display_name) AS donor_display_name,
    c.event_name AS camp_event_name,
    d.created_at
  FROM public.donations d
  JOIN public.organizations o ON o.id = d.organization_id
  JOIN public.profiles p ON p.id = d.donor_user_id
  LEFT JOIN public.donor_profiles dp ON dp.user_id = d.donor_user_id
  LEFT JOIN public.donation_camps c ON c.id = d.camp_id
  WHERE d.organization_id = p_organization_id
    AND (o.owner_user_id = auth.uid() OR public.is_super_admin())
  ORDER BY d.donation_date DESC, d.created_at DESC
  LIMIT 200;
$$;

GRANT EXECUTE ON FUNCTION public.get_org_donations_enriched(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.notify_org_appointment_events()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org RECORD;
BEGIN
  SELECT id, name, owner_user_id INTO v_org
  FROM public.organizations
  WHERE id = NEW.organization_id;

  IF v_org IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.notifications (user_id, type, title, body, link_url)
    VALUES (
      v_org.owner_user_id,
      'org_appointment_requested',
      'New voluntary donor visit request',
      'A donor scheduled a ' || REPLACE(NEW.visit_type, '_', '-') || ' visit for ' || NEW.preferred_date::TEXT || '.',
      '/organization/donors'
    );

    INSERT INTO public.notifications (user_id, type, title, body, link_url)
    VALUES (
      NEW.donor_user_id,
      'appointment_submitted',
      'Visit request recorded: ' || v_org.name,
      'Your voluntary donation visit for ' || NEW.preferred_date::TEXT || ' was sent to ' || v_org.name || '.',
      '/dashboard/organizations'
    );
  ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status IN ('confirmed', 'cancelled') THEN
      INSERT INTO public.notifications (user_id, type, title, body, link_url)
      VALUES (
        NEW.donor_user_id,
        'appointment_status_updated',
        v_org.name || ' visit ' || NEW.status,
        'Your voluntary donation visit on ' || NEW.preferred_date::TEXT || ' is now ' || NEW.status || '.',
        '/dashboard/organizations'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_org_appointment_events ON public.organization_appointments;
CREATE TRIGGER trg_notify_org_appointment_events
  AFTER INSERT OR UPDATE ON public.organization_appointments
  FOR EACH ROW EXECUTE FUNCTION public.notify_org_appointment_events();

CREATE OR REPLACE FUNCTION public.notify_blood_request_cancelled()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.status IN ('active', 'partially_fulfilled') AND NEW.status = 'cancelled' THEN
    INSERT INTO public.notifications (user_id, type, title, body, link_url)
    SELECT
      rr.donor_user_id,
      'blood_request_cancelled',
      'Blood request cancelled (' || NEW.blood_group || ')',
      'The blood request at ' || NEW.hospital_name || ' (' || NEW.city || ') was marked cancelled.',
      '/dashboard/responses'
    FROM public.request_responses rr
    WHERE rr.request_id = NEW.id
      AND rr.status IN ('interested', 'accepted');
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_blood_request_cancelled ON public.blood_requests;
CREATE TRIGGER trg_notify_blood_request_cancelled
  AFTER UPDATE ON public.blood_requests
  FOR EACH ROW EXECUTE FUNCTION public.notify_blood_request_cancelled();
