-- HERO: Community-Based Blood Donation Network
-- Migration 002: Row Level Security, Storage Policies, Auth Trigger, and Safe RPCs

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND account_status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'super_admin' AND account_status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_approved_org_owner(org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organizations o
    JOIN public.profiles p ON p.id = o.owner_user_id
    WHERE o.id = org_id
      AND o.owner_user_id = auth.uid()
      AND o.verification_status = 'approved'
      AND p.account_status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_request_owner(req_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.blood_requests
    WHERE id = req_id AND requester_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.has_responded_to_request(req_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.request_responses
    WHERE request_id = req_id AND donor_user_id = auth.uid()
  );
$$;

-- Prevent organization owner from self-approving or altering verification_status
CREATE OR REPLACE FUNCTION public.protect_organization_verification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR current_setting('role', TRUE) = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NOT public.is_super_admin() THEN
    IF TG_OP = 'INSERT' THEN
      NEW.verification_status := 'pending';
      NEW.verified_by := NULL;
      NEW.verified_at := NULL;
      NEW.verification_notes := NULL;
    ELSIF TG_OP = 'UPDATE' THEN
      IF NEW.verification_status IS DISTINCT FROM OLD.verification_status
         OR NEW.verified_by IS DISTINCT FROM OLD.verified_by
         OR NEW.verified_at IS DISTINCT FROM OLD.verified_at THEN
        RAISE EXCEPTION 'Only an authorized administrator can change organization verification status';
      END IF;
      -- Unapproved organizations cannot enable public voluntary donor acceptance
      IF OLD.verification_status <> 'approved' AND NEW.accepting_voluntary_donors = TRUE THEN
        NEW.accepting_voluntary_donors := FALSE;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_organization_verification
  BEFORE INSERT OR UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.protect_organization_verification();

-- Automatically create profile row on auth.users insert (Google OAuth + Email/Password)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_display_name TEXT;
BEGIN
  v_full_name := COALESCE(
    NEW.raw_user_meta_data ->> 'full_name',
    NEW.raw_user_meta_data ->> 'name',
    split_part(COALESCE(NEW.email, 'HERO Member'), '@', 1)
  );
  v_display_name := COALESCE(
    NEW.raw_user_meta_data ->> 'display_name',
    NEW.raw_user_meta_data ->> 'name',
    v_full_name
  );

  INSERT INTO public.profiles (
    id,
    full_name,
    display_name,
    email,
    phone,
    state,
    district,
    city,
    role,
    terms_accepted_at,
    privacy_accepted_at
  ) VALUES (
    NEW.id,
    v_full_name,
    v_display_name,
    COALESCE(NEW.email, ''),
    NEW.raw_user_meta_data ->> 'phone',
    COALESCE(NEW.raw_user_meta_data ->> 'state', 'Meghalaya'),
    COALESCE(NEW.raw_user_meta_data ->> 'district', 'East Khasi Hills'),
    COALESCE(NEW.raw_user_meta_data ->> 'city', 'Shillong'),
    'individual',
    CASE WHEN (NEW.raw_user_meta_data ->> 'terms_accepted') = 'true' THEN NOW() ELSE NULL END,
    CASE WHEN (NEW.raw_user_meta_data ->> 'terms_accepted') = 'true' THEN NOW() ELSE NULL END
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY ON ALL TABLES
-- ============================================================================
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blood_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donation_centers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donation_camps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.camp_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donation_confirmations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donation_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- 1. locations
CREATE POLICY "locations_public_read" ON public.locations
  FOR SELECT USING (is_active = TRUE OR public.is_super_admin());
CREATE POLICY "locations_admin_write" ON public.locations
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- 2. profiles (strictly private to owner + super_admin)
CREATE POLICY "profiles_owner_or_admin_select" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_super_admin());
CREATE POLICY "profiles_owner_insert" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id AND role = 'individual' AND account_status = 'active');
CREATE POLICY "profiles_owner_or_admin_update" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.is_super_admin())
  WITH CHECK (auth.uid() = id OR public.is_super_admin());

-- 3. donor_profiles (owner + admin direct access; public reads go through RPC)
CREATE POLICY "donor_profiles_owner_or_admin_select" ON public.donor_profiles
  FOR SELECT USING (auth.uid() = user_id OR public.is_super_admin());
CREATE POLICY "donor_profiles_owner_insert" ON public.donor_profiles
  FOR INSERT WITH CHECK (auth.uid() = user_id AND public.is_active_user());
CREATE POLICY "donor_profiles_owner_or_admin_update" ON public.donor_profiles
  FOR UPDATE USING (auth.uid() = user_id OR public.is_super_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_super_admin());
CREATE POLICY "donor_profiles_owner_delete" ON public.donor_profiles
  FOR DELETE USING (auth.uid() = user_id OR public.is_super_admin());

-- 4. blood_requests (owner, responders, or admin direct access; public reads go through RPC)
CREATE POLICY "blood_requests_authorized_select" ON public.blood_requests
  FOR SELECT USING (
    auth.uid() = requester_id
    OR public.is_super_admin()
    OR public.has_responded_to_request(id)
  );
CREATE POLICY "blood_requests_owner_insert" ON public.blood_requests
  FOR INSERT WITH CHECK (auth.uid() = requester_id AND public.is_active_user());
CREATE POLICY "blood_requests_owner_or_admin_update" ON public.blood_requests
  FOR UPDATE USING (auth.uid() = requester_id OR public.is_super_admin())
  WITH CHECK (auth.uid() = requester_id OR public.is_super_admin());

-- 5. request_responses
CREATE POLICY "request_responses_select" ON public.request_responses
  FOR SELECT USING (
    auth.uid() = donor_user_id
    OR public.is_super_admin()
    OR public.is_request_owner(request_id)
  );
CREATE POLICY "request_responses_donor_insert" ON public.request_responses
  FOR INSERT WITH CHECK (
    auth.uid() = donor_user_id
    AND public.is_active_user()
    AND EXISTS (
      SELECT 1 FROM public.blood_requests br
      WHERE br.id = request_id
        AND br.requester_id <> auth.uid()
        AND br.status IN ('active', 'partially_fulfilled')
    )
  );
CREATE POLICY "request_responses_update" ON public.request_responses
  FOR UPDATE USING (
    auth.uid() = donor_user_id
    OR public.is_super_admin()
    OR public.is_request_owner(request_id)
  );

-- 6. organizations (owner + admin direct access; public reads go through RPC so docs stay private)
CREATE POLICY "organizations_owner_or_admin_select" ON public.organizations
  FOR SELECT USING (auth.uid() = owner_user_id OR public.is_super_admin());
CREATE POLICY "organizations_owner_insert" ON public.organizations
  FOR INSERT WITH CHECK (auth.uid() = owner_user_id AND public.is_active_user());
CREATE POLICY "organizations_owner_or_admin_update" ON public.organizations
  FOR UPDATE USING (auth.uid() = owner_user_id OR public.is_super_admin())
  WITH CHECK (auth.uid() = owner_user_id OR public.is_super_admin());

-- 7. donation_centers
CREATE POLICY "donation_centers_select" ON public.donation_centers
  FOR SELECT USING (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.organizations o
      WHERE o.id = organization_id
        AND (o.owner_user_id = auth.uid() OR o.verification_status = 'approved')
    )
  );
CREATE POLICY "donation_centers_owner_write" ON public.donation_centers
  FOR ALL USING (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.organizations o
      WHERE o.id = organization_id AND o.owner_user_id = auth.uid()
    )
  ) WITH CHECK (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.organizations o
      WHERE o.id = organization_id AND o.owner_user_id = auth.uid()
    )
  );

-- 8. organization_requests
CREATE POLICY "org_requests_select" ON public.organization_requests
  FOR SELECT USING (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.organizations o
      WHERE o.id = organization_id
        AND (o.owner_user_id = auth.uid() OR o.verification_status = 'approved')
    )
  );
CREATE POLICY "org_requests_approved_owner_insert" ON public.organization_requests
  FOR INSERT WITH CHECK (public.is_approved_org_owner(organization_id));
CREATE POLICY "org_requests_owner_or_admin_update" ON public.organization_requests
  FOR UPDATE USING (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.organizations o
      WHERE o.id = organization_id AND o.owner_user_id = auth.uid()
    )
  );

-- 9. organization_appointments
CREATE POLICY "org_appointments_select" ON public.organization_appointments
  FOR SELECT USING (
    auth.uid() = donor_user_id
    OR public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.organizations o
      WHERE o.id = organization_id AND o.owner_user_id = auth.uid()
    )
  );
CREATE POLICY "org_appointments_donor_insert" ON public.organization_appointments
  FOR INSERT WITH CHECK (
    auth.uid() = donor_user_id
    AND public.is_active_user()
    AND EXISTS (
      SELECT 1 FROM public.organizations o
      WHERE o.id = organization_id
        AND o.verification_status = 'approved'
        AND o.accepting_voluntary_donors = TRUE
    )
  );
CREATE POLICY "org_appointments_update" ON public.organization_appointments
  FOR UPDATE USING (
    auth.uid() = donor_user_id
    OR public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.organizations o
      WHERE o.id = organization_id AND o.owner_user_id = auth.uid()
    )
  );

-- 10. donation_camps
CREATE POLICY "donation_camps_select" ON public.donation_camps
  FOR SELECT USING (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.organizations o
      WHERE o.id = organization_id
        AND (o.owner_user_id = auth.uid() OR o.verification_status = 'approved')
    )
  );
CREATE POLICY "donation_camps_approved_owner_insert" ON public.donation_camps
  FOR INSERT WITH CHECK (public.is_approved_org_owner(organization_id));
CREATE POLICY "donation_camps_owner_or_admin_update" ON public.donation_camps
  FOR UPDATE USING (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.organizations o
      WHERE o.id = organization_id AND o.owner_user_id = auth.uid()
    )
  );

-- 11. camp_registrations
CREATE POLICY "camp_registrations_select" ON public.camp_registrations
  FOR SELECT USING (
    auth.uid() = user_id
    OR public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.donation_camps c
      JOIN public.organizations o ON o.id = c.organization_id
      WHERE c.id = camp_id AND o.owner_user_id = auth.uid()
    )
  );
CREATE POLICY "camp_registrations_user_insert" ON public.camp_registrations
  FOR INSERT WITH CHECK (
    auth.uid() = user_id
    AND public.is_active_user()
    AND EXISTS (
      SELECT 1 FROM public.donation_camps c
      JOIN public.organizations o ON o.id = c.organization_id
      WHERE c.id = camp_id
        AND o.verification_status = 'approved'
        AND c.status IN ('upcoming', 'ongoing')
    )
  );
CREATE POLICY "camp_registrations_update" ON public.camp_registrations
  FOR UPDATE USING (
    auth.uid() = user_id
    OR public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.donation_camps c
      JOIN public.organizations o ON o.id = c.organization_id
      WHERE c.id = camp_id AND o.owner_user_id = auth.uid()
    )
  );

-- 12. donations
CREATE POLICY "donations_select" ON public.donations
  FOR SELECT USING (
    auth.uid() = donor_user_id
    OR auth.uid() = recipient_user_id
    OR public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.organizations o
      WHERE o.id = organization_id AND o.owner_user_id = auth.uid()
    )
  );
CREATE POLICY "donations_admin_update" ON public.donations
  FOR UPDATE USING (public.is_super_admin());

-- 13. donation_confirmations
CREATE POLICY "donation_confirmations_select" ON public.donation_confirmations
  FOR SELECT USING (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.donations d
      WHERE d.id = donation_id
        AND (
          d.donor_user_id = auth.uid()
          OR d.recipient_user_id = auth.uid()
          OR EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = d.organization_id AND o.owner_user_id = auth.uid())
        )
    )
  );

-- 14. donation_history
CREATE POLICY "donation_history_select" ON public.donation_history
  FOR SELECT USING (auth.uid() = donor_user_id OR public.is_super_admin());

-- 15. notifications
CREATE POLICY "notifications_owner_select" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id OR public.is_super_admin());
CREATE POLICY "notifications_owner_update" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 16. user_reports
CREATE POLICY "user_reports_select" ON public.user_reports
  FOR SELECT USING (auth.uid() = reporter_user_id OR public.is_super_admin());
CREATE POLICY "user_reports_insert" ON public.user_reports
  FOR INSERT WITH CHECK (auth.uid() = reporter_user_id AND public.is_active_user());
CREATE POLICY "user_reports_admin_update" ON public.user_reports
  FOR UPDATE USING (public.is_super_admin());

-- 17. contact_access_logs
CREATE POLICY "contact_access_logs_select" ON public.contact_access_logs
  FOR SELECT USING (auth.uid() = viewer_user_id OR public.is_super_admin());

-- 18. admin_audit_logs
CREATE POLICY "admin_audit_logs_admin_only" ON public.admin_audit_logs
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- ============================================================================
-- STORAGE BUCKET FOR ORGANIZATION VERIFICATION DOCUMENTS (PRIVATE)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'verification-documents',
  'verification-documents',
  FALSE,
  5242880,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "org_docs_owner_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'verification-documents'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

CREATE POLICY "org_docs_owner_or_admin_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'verification-documents'
    AND (
      (storage.foldername(name))[1] = auth.uid()::TEXT
      OR public.is_super_admin()
    )
  );

CREATE POLICY "org_docs_owner_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'verification-documents'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

-- ============================================================================
-- SECURITY DEFINER PUBLIC DISCOVERY & WORKFLOW RPCs
-- ============================================================================

-- A. Public Donor Search (ZERO private PII: no phone, email, locality, or auth user_id)
CREATE OR REPLACE FUNCTION public.search_public_donors(
  p_blood_group TEXT DEFAULT NULL,
  p_state TEXT DEFAULT 'Meghalaya',
  p_district TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_availability TEXT DEFAULT NULL
)
RETURNS TABLE (
  donor_id UUID,
  display_name TEXT,
  blood_group TEXT,
  state TEXT,
  district TEXT,
  city TEXT,
  availability TEXT,
  show_contribution_count BOOLEAN,
  recorded_donations_count BIGINT,
  contact_sharing_consent BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    dp.id AS donor_id,
    dp.display_name,
    dp.blood_group,
    dp.state,
    dp.district,
    dp.city,
    dp.availability,
    dp.show_contribution_count,
    CASE
      WHEN dp.show_contribution_count THEN (
        SELECT COUNT(*) FROM public.donation_history dh
        WHERE dh.donor_user_id = dp.user_id
          AND dh.verification_status <> 'disputed'
      )
      ELSE NULL
    END AS recorded_donations_count,
    dp.contact_sharing_consent
  FROM public.donor_profiles dp
  JOIN public.profiles p ON p.id = dp.user_id
  WHERE p.account_status = 'active'
    AND dp.public_listing_consent = TRUE
    AND dp.availability <> 'hidden'
    AND (p_blood_group IS NULL OR p_blood_group = '' OR dp.blood_group = p_blood_group)
    AND (p_state IS NULL OR p_state = '' OR dp.state = p_state)
    AND (p_district IS NULL OR p_district = '' OR dp.district = p_district)
    AND (p_city IS NULL OR p_city = '' OR LOWER(dp.city) = LOWER(p_city))
    AND (p_availability IS NULL OR p_availability = '' OR dp.availability = p_availability)
  ORDER BY
    CASE WHEN dp.availability = 'available' THEN 0 ELSE 1 END,
    dp.updated_at DESC
  LIMIT 100;
$$;

-- B. Public Donor Profile & Consent-Aware Appreciation History (ZERO private recipient details)
CREATE OR REPLACE FUNCTION public.get_public_donor_profile(p_donor_id UUID)
RETURNS TABLE (
  donor_id UUID,
  display_name TEXT,
  blood_group TEXT,
  state TEXT,
  district TEXT,
  city TEXT,
  availability TEXT,
  show_contribution_count BOOLEAN,
  show_donation_history BOOLEAN,
  recorded_donations_count BIGINT,
  contact_sharing_consent BOOLEAN,
  history JSONB
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    dp.id AS donor_id,
    dp.display_name,
    dp.blood_group,
    dp.state,
    dp.district,
    dp.city,
    dp.availability,
    dp.show_contribution_count,
    dp.show_donation_history,
    CASE
      WHEN dp.show_contribution_count THEN (
        SELECT COUNT(*) FROM public.donation_history dh
        WHERE dh.donor_user_id = dp.user_id
          AND dh.verification_status <> 'disputed'
      )
      ELSE NULL
    END AS recorded_donations_count,
    dp.contact_sharing_consent,
    CASE
      WHEN dp.show_donation_history THEN COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', dh.id,
            'contribution_type', dh.contribution_type,
            'donation_date', dh.donation_date,
            'verification_status', dh.verification_status,
            'is_verified_by_org', dh.is_verified_by_org
          )
          ORDER BY dh.donation_date DESC
        )
        FROM public.donation_history dh
        WHERE dh.donor_user_id = dp.user_id
          AND dh.verification_status <> 'disputed'
      ), '[]'::JSONB)
      ELSE '[]'::JSONB
    END AS history
  FROM public.donor_profiles dp
  JOIN public.profiles p ON p.id = dp.user_id
  WHERE dp.id = p_donor_id
    AND p.account_status = 'active'
    AND dp.public_listing_consent = TRUE
    AND dp.availability <> 'hidden';
$$;

-- C. Public Blood Requests Discovery (Excludes private patient_reference and private contact_number)
CREATE OR REPLACE FUNCTION public.list_public_blood_requests(
  p_blood_group TEXT DEFAULT NULL,
  p_state TEXT DEFAULT 'Meghalaya',
  p_district TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  blood_group TEXT,
  units_required INTEGER,
  units_fulfilled INTEGER,
  hospital_name TEXT,
  hospital_address TEXT,
  state TEXT,
  district TEXT,
  city TEXT,
  required_by TIMESTAMPTZ,
  urgency TEXT,
  additional_info TEXT,
  status TEXT,
  created_at TIMESTAMPTZ,
  responses_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    br.id,
    br.blood_group,
    br.units_required,
    br.units_fulfilled,
    br.hospital_name,
    br.hospital_address,
    br.state,
    br.district,
    br.city,
    br.required_by,
    br.urgency,
    br.additional_info,
    br.status,
    br.created_at,
    (SELECT COUNT(*) FROM public.request_responses rr WHERE rr.request_id = br.id AND rr.status <> 'withdrawn') AS responses_count
  FROM public.blood_requests br
  JOIN public.profiles p ON p.id = br.requester_id
  WHERE p.account_status = 'active'
    AND br.status IN ('active', 'partially_fulfilled')
    AND (p_blood_group IS NULL OR p_blood_group = '' OR br.blood_group = p_blood_group)
    AND (p_state IS NULL OR p_state = '' OR br.state = p_state)
    AND (p_district IS NULL OR p_district = '' OR br.district = p_district)
    AND (p_city IS NULL OR p_city = '' OR LOWER(br.city) = LOWER(p_city))
  ORDER BY
    CASE br.urgency WHEN 'critical' THEN 0 WHEN 'urgent' THEN 1 ELSE 2 END,
    br.required_by ASC
  LIMIT 100;
$$;

CREATE OR REPLACE FUNCTION public.get_public_blood_request(p_request_id UUID)
RETURNS TABLE (
  id UUID,
  blood_group TEXT,
  units_required INTEGER,
  units_fulfilled INTEGER,
  relationship_to_patient TEXT,
  hospital_name TEXT,
  hospital_address TEXT,
  state TEXT,
  district TEXT,
  city TEXT,
  required_by TIMESTAMPTZ,
  urgency TEXT,
  additional_info TEXT,
  status TEXT,
  created_at TIMESTAMPTZ,
  responses_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    br.id,
    br.blood_group,
    br.units_required,
    br.units_fulfilled,
    br.relationship_to_patient,
    br.hospital_name,
    br.hospital_address,
    br.state,
    br.district,
    br.city,
    br.required_by,
    br.urgency,
    br.additional_info,
    br.status,
    br.created_at,
    (SELECT COUNT(*) FROM public.request_responses rr WHERE rr.request_id = br.id AND rr.status <> 'withdrawn') AS responses_count
  FROM public.blood_requests br
  JOIN public.profiles p ON p.id = br.requester_id
  WHERE br.id = p_request_id
    AND p.account_status = 'active';
$$;

-- D. Public Approved Organizations Directory (Includes voluntary centers even with 0 active requirements)
CREATE OR REPLACE FUNCTION public.list_public_organizations(
  p_state TEXT DEFAULT 'Meghalaya',
  p_district TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_only_accepting BOOLEAN DEFAULT FALSE,
  p_org_type TEXT DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  name TEXT,
  organization_type TEXT,
  verification_status TEXT,
  state TEXT,
  district TEXT,
  city TEXT,
  address TEXT,
  website TEXT,
  official_phone TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  accepting_voluntary_donors BOOLEAN,
  donation_status TEXT,
  walk_in_allowed BOOLEAN,
  appointment_required BOOLEAN,
  available_days TEXT[],
  opening_hours TEXT,
  contact_instructions TEXT,
  donation_instructions TEXT,
  facility_address TEXT,
  active_requirements_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    o.id,
    o.name,
    o.organization_type,
    o.verification_status,
    o.state,
    o.district,
    o.city,
    o.address,
    o.website,
    CASE WHEN COALESCE(dc.phone_public_authorized, TRUE) THEN o.official_phone ELSE NULL END AS official_phone,
    o.latitude,
    o.longitude,
    o.accepting_voluntary_donors,
    o.donation_status,
    COALESCE(dc.walk_in_allowed, FALSE) AS walk_in_allowed,
    COALESCE(dc.appointment_required, FALSE) AS appointment_required,
    COALESCE(dc.available_days, '{}'::TEXT[]) AS available_days,
    dc.opening_hours,
    dc.contact_instructions,
    dc.donation_instructions,
    COALESCE(dc.facility_address, o.address) AS facility_address,
    (
      SELECT COUNT(*) FROM public.organization_requests req
      WHERE req.organization_id = o.id AND req.status IN ('active', 'partially_fulfilled')
    ) AS active_requirements_count
  FROM public.organizations o
  JOIN public.profiles p ON p.id = o.owner_user_id
  LEFT JOIN public.donation_centers dc ON dc.organization_id = o.id
  WHERE o.verification_status = 'approved'
    AND p.account_status = 'active'
    AND (p_state IS NULL OR p_state = '' OR o.state = p_state)
    AND (p_district IS NULL OR p_district = '' OR o.district = p_district)
    AND (p_city IS NULL OR p_city = '' OR LOWER(o.city) = LOWER(p_city))
    AND (NOT p_only_accepting OR o.accepting_voluntary_donors = TRUE)
    AND (p_org_type IS NULL OR p_org_type = '' OR o.organization_type = p_org_type)
  ORDER BY o.accepting_voluntary_donors DESC, o.name ASC;
$$;

CREATE OR REPLACE FUNCTION public.get_public_organization(p_org_id UUID)
RETURNS TABLE (
  id UUID,
  name TEXT,
  organization_type TEXT,
  verification_status TEXT,
  state TEXT,
  district TEXT,
  city TEXT,
  address TEXT,
  website TEXT,
  official_phone TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  accepting_voluntary_donors BOOLEAN,
  donation_status TEXT,
  walk_in_allowed BOOLEAN,
  appointment_required BOOLEAN,
  available_days TEXT[],
  opening_hours TEXT,
  contact_instructions TEXT,
  donation_instructions TEXT,
  facility_address TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    o.id,
    o.name,
    o.organization_type,
    o.verification_status,
    o.state,
    o.district,
    o.city,
    o.address,
    o.website,
    CASE WHEN COALESCE(dc.phone_public_authorized, TRUE) THEN o.official_phone ELSE NULL END AS official_phone,
    o.latitude,
    o.longitude,
    o.accepting_voluntary_donors,
    o.donation_status,
    COALESCE(dc.walk_in_allowed, FALSE) AS walk_in_allowed,
    COALESCE(dc.appointment_required, FALSE) AS appointment_required,
    COALESCE(dc.available_days, '{}'::TEXT[]) AS available_days,
    dc.opening_hours,
    dc.contact_instructions,
    dc.donation_instructions,
    COALESCE(dc.facility_address, o.address) AS facility_address
  FROM public.organizations o
  JOIN public.profiles p ON p.id = o.owner_user_id
  LEFT JOIN public.donation_centers dc ON dc.organization_id = o.id
  WHERE o.id = p_org_id
    AND o.verification_status = 'approved'
    AND p.account_status = 'active';
$$;

-- E. Public Camps Discovery
CREATE OR REPLACE FUNCTION public.list_public_camps(
  p_state TEXT DEFAULT 'Meghalaya',
  p_district TEXT DEFAULT NULL,
  p_from_date DATE DEFAULT NULL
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
  description TEXT,
  registration_requirements TEXT,
  contact_info TEXT,
  max_slots INTEGER,
  registered_count BIGINT,
  registration_deadline TIMESTAMPTZ,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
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
    c.description,
    c.registration_requirements,
    c.contact_info,
    c.max_slots,
    (SELECT COUNT(*) FROM public.camp_registrations cr WHERE cr.camp_id = c.id AND cr.status <> 'cancelled') AS registered_count,
    c.registration_deadline,
    c.latitude,
    c.longitude,
    c.status
  FROM public.donation_camps c
  JOIN public.organizations o ON o.id = c.organization_id
  JOIN public.profiles p ON p.id = o.owner_user_id
  WHERE o.verification_status = 'approved'
    AND p.account_status = 'active'
    AND c.status IN ('upcoming', 'ongoing')
    AND (p_state IS NULL OR p_state = '' OR c.state = p_state)
    AND (p_district IS NULL OR p_district = '' OR c.district = p_district)
    AND (p_from_date IS NULL OR c.event_date >= p_from_date)
  ORDER BY c.event_date ASC, c.start_time ASC;
$$;

-- F. Authorized Contact Reveal (Authenticated + Consent Checked + Rate Limited + Audited)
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
        OR EXISTS (
          SELECT 1 FROM public.request_responses rr
          WHERE rr.request_id = br.id
            AND rr.donor_user_id = v_viewer
            AND rr.status IN ('interested', 'accepted', 'completed')
        )
      );

    IF v_target_user_id IS NULL THEN
      RAISE EXCEPTION 'Express interest in this blood request before accessing coordinator contact details';
    END IF;

  ELSIF p_context_type = 'request_response' THEN
    SELECT rr.donor_user_id, p.phone, p.display_name
    INTO v_target_user_id, v_phone, v_display_name
    FROM public.request_responses rr
    JOIN public.blood_requests br ON br.id = rr.request_id
    JOIN public.profiles p ON p.id = rr.donor_user_id
    WHERE rr.id = p_context_id
      AND br.requester_id = v_viewer
      AND rr.share_contact_consent = TRUE
      AND rr.status IN ('interested', 'accepted', 'completed');

    IF v_target_user_id IS NULL THEN
      RAISE EXCEPTION 'Donor contact sharing is not enabled for this response';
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

-- G. Atomic Donation Confirmation / Verification / Dispute RPC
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
  p_resolved_status TEXT DEFAULT NULL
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
BEGIN
  IF v_actor IS NULL OR NOT public.is_active_user() THEN
    RAISE EXCEPTION 'Active authentication required';
  END IF;

  IF p_action = 'recipient_confirm' THEN
    SELECT * INTO v_req FROM public.blood_requests WHERE id = p_request_id;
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
    LIMIT 1;

    IF v_donation IS NULL THEN
      INSERT INTO public.donations (
        donor_user_id, pathway, request_id, recipient_user_id,
        blood_group, units, donation_date, facility_name,
        verification_status, thank_you_message,
        thank_you_sent_at
      ) VALUES (
        p_donor_user_id, 'individual', p_request_id, v_actor,
        v_req.blood_group, GREATEST(1, LEAST(p_units, 5)), p_donation_date, v_req.hospital_name,
        'recipient_reported', NULLIF(TRIM(p_thank_you_message), ''),
        CASE WHEN NULLIF(TRIM(p_thank_you_message), '') IS NOT NULL THEN NOW() ELSE NULL END
      ) RETURNING id INTO v_new_id;
      v_new_status := 'recipient_reported';
    ELSE
      v_new_id := v_donation.id;
      v_new_status := CASE
        WHEN v_donation.verification_status IN ('donor_reported', 'both_confirmed') THEN 'both_confirmed'
        ELSE 'recipient_reported'
      END;
      UPDATE public.donations
      SET verification_status = v_new_status,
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
    SET units_fulfilled = LEAST(units_required, units_fulfilled + GREATEST(1, LEAST(p_units, 5))),
        status = CASE
          WHEN units_fulfilled + GREATEST(1, LEAST(p_units, 5)) >= units_required THEN 'fulfilled'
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
      COALESCE(NULLIF(TRIM(p_thank_you_message), ''), 'The recipient confirmed receiving blood from you. Thank you for making a difference.'),
      '/dashboard/appreciation'
    );

    RETURN v_new_id;

  ELSIF p_action = 'donor_confirm' THEN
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
    LIMIT 1;

    IF v_donation IS NULL THEN
      INSERT INTO public.donations (
        donor_user_id, pathway, request_id, recipient_user_id,
        blood_group, units, donation_date, facility_name, verification_status
      ) VALUES (
        v_actor, 'individual', p_request_id, v_req.requester_id,
        v_req.blood_group, 1, p_donation_date, v_req.hospital_name, 'donor_reported'
      ) RETURNING id INTO v_new_id;
      v_new_status := 'donor_reported';
    ELSE
      v_new_id := v_donation.id;
      v_new_status := CASE
        WHEN v_donation.verification_status IN ('recipient_reported', 'both_confirmed') THEN 'both_confirmed'
        ELSE 'donor_reported'
      END;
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
      'A donor reported donating for your blood request. Please confirm in My Requests when verified.',
      '/dashboard/requests'
    );

    RETURN v_new_id;

  ELSIF p_action = 'org_verify' THEN
    SELECT * INTO v_org FROM public.organizations
    WHERE id = p_organization_id AND owner_user_id = v_actor AND verification_status = 'approved';
    IF v_org IS NULL THEN
      RAISE EXCEPTION 'Only approved organizations can record verified facility donations';
    END IF;

    SELECT blood_group INTO v_blood_group FROM public.donor_profiles WHERE user_id = p_donor_user_id;
    IF v_blood_group IS NULL THEN
      v_blood_group := 'O+';
    END IF;

    v_pathway := CASE WHEN p_camp_id IS NOT NULL THEN 'camp' ELSE 'organization' END;
    v_contrib_type := CASE WHEN p_camp_id IS NOT NULL THEN 'camp' ELSE 'hospital' END;
    v_facility := v_org.name;

    INSERT INTO public.donations (
      donor_user_id, pathway, organization_id, camp_id,
      blood_group, units, donation_date, facility_name, verification_status
    ) VALUES (
      p_donor_user_id, v_pathway, p_organization_id, p_camp_id,
      v_blood_group, GREATEST(1, LEAST(p_units, 5)), p_donation_date, v_facility, 'organization_verified'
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
    SELECT * INTO v_donation FROM public.donations WHERE id = p_donation_id;
    IF v_donation IS NULL THEN
      RAISE EXCEPTION 'Donation record not found';
    END IF;
    IF v_actor <> v_donation.donor_user_id AND v_actor <> v_donation.recipient_user_id THEN
      RAISE EXCEPTION 'Not authorized to dispute this donation record';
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

    RETURN p_donation_id;

  ELSIF p_action = 'admin_resolve' THEN
    IF NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Admin authorization required';
    END IF;
    v_new_status := COALESCE(p_resolved_status, 'admin_reviewed');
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

GRANT EXECUTE ON FUNCTION public.search_public_donors TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_donor_profile TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_public_blood_requests TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_blood_request TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_public_organizations TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_organization TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_public_camps TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reveal_authorized_contact TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_donation_event TO authenticated;
