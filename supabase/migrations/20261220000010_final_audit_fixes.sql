-- Final Regression & UX Fixes Migration (010)
-- Fixes:
-- 1. Standardize p_city matching in list_public_org_requirements & list_public_camps to partial LIKE (consistent with donor/org/request search)
-- 2. Filter out past-date camps in list_public_camps using IST (Asia/Kolkata) date and use IST date in is_camp_open_for_registration
-- 3. Add secure lookup_donor_for_verified_org RPC so approved organizations can find walk-in donors by exact email, 10-digit phone, or UUID without exposing raw contacts

-- ============================================================================
-- 1. STANDARDIZE list_public_org_requirements CITY SUBSTRING MATCHING
-- ============================================================================
CREATE OR REPLACE FUNCTION public.list_public_org_requirements(
  p_state TEXT DEFAULT 'Meghalaya',
  p_district TEXT DEFAULT NULL,
  p_blood_group TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL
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
    AND (p_city IS NULL OR TRIM(p_city) = '' OR LOWER(r.city) LIKE '%' || LOWER(TRIM(p_city)) || '%')
  ORDER BY r.required_date ASC, r.created_at DESC
  LIMIT 100;
$$;

GRANT EXECUTE ON FUNCTION public.list_public_org_requirements(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

-- ============================================================================
-- 2. FIX list_public_camps & is_camp_open_for_registration (IST date + partial city match)
-- ============================================================================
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
      AND c.event_date >= (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE
      AND (c.registration_deadline IS NULL OR c.registration_deadline > NOW())
  );
$$;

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
    AND (p_city IS NULL OR TRIM(p_city) = '' OR LOWER(c.city) LIKE '%' || LOWER(TRIM(p_city)) || '%')
    AND c.event_date >= COALESCE(p_from_date, (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE)
  ORDER BY c.event_date ASC, c.start_time ASC;
$$;

GRANT EXECUTE ON FUNCTION public.list_public_camps(TEXT, TEXT, DATE, TEXT) TO anon, authenticated;

-- ============================================================================
-- 3. SECURE WALK-IN DONOR LOOKUP FOR APPROVED ORGANIZATIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.lookup_donor_for_verified_org(
  p_organization_id UUID,
  p_query TEXT
)
RETURNS TABLE (
  user_id UUID,
  display_name TEXT,
  blood_group TEXT,
  city TEXT,
  district TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_query TEXT := TRIM(COALESCE(p_query, ''));
  v_uuid UUID;
  v_digits10 TEXT;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.organizations o
    JOIN public.profiles op ON op.id = o.owner_user_id
    WHERE o.id = p_organization_id
      AND o.owner_user_id = v_actor
      AND o.verification_status = 'approved'
      AND op.account_status = 'active'
  ) THEN
    RAISE EXCEPTION 'Only an active, approved organization can look up registered donors';
  END IF;

  IF LENGTH(v_query) < 3 THEN
    RETURN;
  END IF;

  IF v_query ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_uuid := v_query::UUID;
    RETURN QUERY
    SELECT
      p.id AS user_id,
      COALESCE(dp.display_name, p.display_name) AS display_name,
      dp.blood_group,
      COALESCE(dp.city, p.city) AS city,
      COALESCE(dp.district, p.district) AS district
    FROM public.profiles p
    LEFT JOIN public.donor_profiles dp ON dp.user_id = p.id
    WHERE p.account_status = 'active'
      AND (p.id = v_uuid OR dp.id = v_uuid)
    LIMIT 5;
    RETURN;
  END IF;

  v_digits10 := RIGHT(REGEXP_REPLACE(v_query, '\D', '', 'g'), 10);

  RETURN QUERY
  SELECT
    p.id AS user_id,
    COALESCE(dp.display_name, p.display_name) AS display_name,
    dp.blood_group,
    COALESCE(dp.city, p.city) AS city,
    COALESCE(dp.district, p.district) AS district
  FROM public.profiles p
  LEFT JOIN public.donor_profiles dp ON dp.user_id = p.id
  WHERE p.account_status = 'active'
    AND (
      (POSITION('@' IN v_query) > 0 AND LOWER(TRIM(p.email)) = LOWER(v_query))
      OR (
        LENGTH(v_digits10) = 10
        AND LENGTH(REGEXP_REPLACE(COALESCE(p.phone, ''), '\D', '', 'g')) >= 10
        AND RIGHT(REGEXP_REPLACE(COALESCE(p.phone, ''), '\D', '', 'g'), 10) = v_digits10
      )
    )
  LIMIT 5;
END;
$$;

REVOKE ALL ON FUNCTION public.lookup_donor_for_verified_org(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_donor_for_verified_org(UUID, TEXT) TO authenticated;
