-- HERO Incremental Update Migration 004
-- Preserves all existing tables and data.
-- 1. Adds landmark and postal_code fields for structured Meghalaya addresses (map-free).
-- 2. Updates public discovery RPCs to return landmark & postal_code and support flexible city text matching.

ALTER TABLE public.blood_requests
  ADD COLUMN IF NOT EXISTS landmark TEXT,
  ADD COLUMN IF NOT EXISTS postal_code TEXT;

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS landmark TEXT,
  ADD COLUMN IF NOT EXISTS postal_code TEXT;

ALTER TABLE public.donation_camps
  ADD COLUMN IF NOT EXISTS landmark TEXT,
  ADD COLUMN IF NOT EXISTS postal_code TEXT;

-- Update search_public_donors to allow partial/case-insensitive city text matching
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
    AND (p_city IS NULL OR TRIM(p_city) = '' OR LOWER(dp.city) LIKE '%' || LOWER(TRIM(p_city)) || '%')
    AND (p_availability IS NULL OR p_availability = '' OR dp.availability = p_availability)
  ORDER BY
    CASE WHEN dp.availability = 'available' THEN 0 ELSE 1 END,
    dp.updated_at DESC
  LIMIT 100;
$$;

-- Update blood request RPCs to include landmark & postal_code (requires DROP first when return table changes)
DROP FUNCTION IF EXISTS public.list_public_blood_requests(TEXT, TEXT, TEXT, TEXT);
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
  landmark TEXT,
  postal_code TEXT,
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
    br.landmark,
    br.postal_code,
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
    AND (p_city IS NULL OR TRIM(p_city) = '' OR LOWER(br.city) LIKE '%' || LOWER(TRIM(p_city)) || '%')
  ORDER BY
    CASE br.urgency WHEN 'critical' THEN 0 WHEN 'urgent' THEN 1 ELSE 2 END,
    br.required_by ASC
  LIMIT 100;
$$;

DROP FUNCTION IF EXISTS public.get_public_blood_request(UUID);
CREATE OR REPLACE FUNCTION public.get_public_blood_request(p_request_id UUID)
RETURNS TABLE (
  id UUID,
  blood_group TEXT,
  units_required INTEGER,
  units_fulfilled INTEGER,
  relationship_to_patient TEXT,
  hospital_name TEXT,
  hospital_address TEXT,
  landmark TEXT,
  postal_code TEXT,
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
    br.landmark,
    br.postal_code,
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

-- Update organization public RPCs (no latitude/longitude dependency; include landmark & postal_code)
DROP FUNCTION IF EXISTS public.list_public_organizations(TEXT, TEXT, TEXT, BOOLEAN, TEXT);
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
  landmark TEXT,
  postal_code TEXT,
  website TEXT,
  official_phone TEXT,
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
    o.landmark,
    o.postal_code,
    o.website,
    CASE WHEN COALESCE(dc.phone_public_authorized, TRUE) THEN o.official_phone ELSE NULL END AS official_phone,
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
    AND (p_city IS NULL OR TRIM(p_city) = '' OR LOWER(o.city) LIKE '%' || LOWER(TRIM(p_city)) || '%')
    AND (NOT p_only_accepting OR o.accepting_voluntary_donors = TRUE)
    AND (p_org_type IS NULL OR p_org_type = '' OR o.organization_type = p_org_type)
  ORDER BY o.accepting_voluntary_donors DESC, o.name ASC;
$$;

DROP FUNCTION IF EXISTS public.get_public_organization(UUID);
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
  landmark TEXT,
  postal_code TEXT,
  website TEXT,
  official_phone TEXT,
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
    o.landmark,
    o.postal_code,
    o.website,
    CASE WHEN COALESCE(dc.phone_public_authorized, TRUE) THEN o.official_phone ELSE NULL END AS official_phone,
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

-- Update camp RPC (map-free, with landmark & postal_code)
DROP FUNCTION IF EXISTS public.list_public_camps(TEXT, TEXT, DATE);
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
    AND (p_from_date IS NULL OR c.event_date >= p_from_date)
  ORDER BY c.event_date ASC, c.start_time ASC;
$$;

GRANT EXECUTE ON FUNCTION public.search_public_donors TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_public_blood_requests TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_blood_request TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_public_organizations TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_organization TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_public_camps TO anon, authenticated;
