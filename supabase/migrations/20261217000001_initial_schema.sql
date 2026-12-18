-- HERO: Community-Based Blood Donation Network
-- Migration 001: Initial normalized relational schema

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. LOCATIONS (Database-driven States, Districts, and Cities/Towns)
-- ============================================================================
CREATE TABLE public.locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  state TEXT NOT NULL,
  district TEXT NOT NULL,
  city TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT locations_unique_entry UNIQUE (state, district, city)
);

CREATE INDEX idx_locations_state_district ON public.locations (state, district, is_active);

-- ============================================================================
-- 2. PROFILES (One unified account per user: Individual, Org owner, or Admin)
-- ============================================================================
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  date_of_birth DATE,
  state TEXT NOT NULL DEFAULT 'Meghalaya',
  district TEXT NOT NULL DEFAULT 'East Khasi Hills',
  city TEXT NOT NULL DEFAULT 'Shillong',
  locality TEXT,
  role TEXT NOT NULL DEFAULT 'individual'
    CHECK (role IN ('individual', 'organization', 'super_admin')),
  account_status TEXT NOT NULL DEFAULT 'active'
    CHECK (account_status IN ('active', 'suspended')),
  terms_accepted_at TIMESTAMPTZ,
  privacy_accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_profiles_role_status ON public.profiles (role, account_status);
CREATE INDEX idx_profiles_location ON public.profiles (state, district, city);

-- ============================================================================
-- 3. DONOR PROFILES (Optional donor activation on any individual account)
-- ============================================================================
CREATE TABLE public.donor_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles (id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  blood_group TEXT NOT NULL
    CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  state TEXT NOT NULL DEFAULT 'Meghalaya',
  district TEXT NOT NULL,
  city TEXT NOT NULL,
  locality TEXT,
  last_donation_date DATE,
  availability TEXT NOT NULL DEFAULT 'available'
    CHECK (availability IN ('available', 'temporarily_unavailable', 'hidden')),
  public_listing_consent BOOLEAN NOT NULL DEFAULT TRUE,
  contact_sharing_consent BOOLEAN NOT NULL DEFAULT FALSE,
  show_contribution_count BOOLEAN NOT NULL DEFAULT TRUE,
  show_donation_history BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_donor_profiles_search
  ON public.donor_profiles (blood_group, state, district, city, availability, public_listing_consent);

-- ============================================================================
-- 4. BLOOD REQUESTS (Individual requests for self, family, or friends)
-- ============================================================================
CREATE TABLE public.blood_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  blood_group TEXT NOT NULL
    CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  units_required INTEGER NOT NULL CHECK (units_required >= 1 AND units_required <= 20),
  units_fulfilled INTEGER NOT NULL DEFAULT 0 CHECK (units_fulfilled >= 0),
  patient_reference TEXT,
  relationship_to_patient TEXT NOT NULL DEFAULT 'self'
    CHECK (relationship_to_patient IN ('self', 'family', 'friend', 'other')),
  hospital_name TEXT NOT NULL,
  hospital_address TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'Meghalaya',
  district TEXT NOT NULL,
  city TEXT NOT NULL,
  required_by TIMESTAMPTZ NOT NULL,
  urgency TEXT NOT NULL DEFAULT 'urgent'
    CHECK (urgency IN ('critical', 'urgent', 'standard')),
  contact_number TEXT NOT NULL,
  additional_info TEXT,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'partially_fulfilled', 'fulfilled', 'cancelled', 'expired')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_blood_requests_discovery
  ON public.blood_requests (status, blood_group, state, district, city, required_by);
CREATE INDEX idx_blood_requests_requester ON public.blood_requests (requester_id, created_at DESC);

-- ============================================================================
-- 5. REQUEST RESPONSES (Donors expressing interest in an individual request)
-- ============================================================================
CREATE TABLE public.request_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.blood_requests (id) ON DELETE CASCADE,
  donor_user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'interested'
    CHECK (status IN ('interested', 'accepted', 'withdrawn', 'completed')),
  message TEXT,
  share_contact_consent BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT request_responses_unique UNIQUE (request_id, donor_user_id)
);

CREATE INDEX idx_request_responses_request ON public.request_responses (request_id, status);
CREATE INDEX idx_request_responses_donor ON public.request_responses (donor_user_id, created_at DESC);

-- ============================================================================
-- 6. ORGANIZATIONS (Hospitals, Licensed Blood Banks, Donation Organizations)
-- ============================================================================
CREATE TABLE public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL UNIQUE REFERENCES public.profiles (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  organization_type TEXT NOT NULL
    CHECK (organization_type IN ('hospital', 'licensed_blood_bank', 'donation_organization')),
  official_email TEXT NOT NULL,
  official_phone TEXT NOT NULL,
  authorized_rep_name TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'Meghalaya',
  district TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT NOT NULL,
  website TEXT,
  registration_number TEXT NOT NULL,
  license_number TEXT,
  verification_document_paths TEXT[] NOT NULL DEFAULT '{}',
  verification_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'approved', 'rejected', 'suspended')),
  verification_notes TEXT,
  verified_by UUID REFERENCES public.profiles (id),
  verified_at TIMESTAMPTZ,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  map_place_id TEXT,
  accepting_voluntary_donors BOOLEAN NOT NULL DEFAULT FALSE,
  donation_status TEXT NOT NULL DEFAULT 'temporarily_not_accepting'
    CHECK (donation_status IN (
      'accepting_walk_in',
      'appointment_required',
      'temporarily_not_accepting',
      'closed'
    )),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_organizations_public_dir
  ON public.organizations (verification_status, accepting_voluntary_donors, state, district, city);

-- ============================================================================
-- 7. DONATION CENTERS (Voluntary donor collection details per organization)
-- ============================================================================
CREATE TABLE public.donation_centers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL UNIQUE REFERENCES public.organizations (id) ON DELETE CASCADE,
  walk_in_allowed BOOLEAN NOT NULL DEFAULT TRUE,
  appointment_required BOOLEAN NOT NULL DEFAULT FALSE,
  available_days TEXT[] NOT NULL DEFAULT ARRAY['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  opening_hours TEXT,
  contact_instructions TEXT,
  facility_address TEXT,
  donation_instructions TEXT,
  phone_public_authorized BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 8. ORGANIZATION BLOOD REQUIREMENTS (Separate from voluntary donor directory)
-- ============================================================================
CREATE TABLE public.organization_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
  blood_group TEXT NOT NULL
    CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  units_required INTEGER NOT NULL CHECK (units_required >= 1 AND units_required <= 100),
  units_fulfilled INTEGER NOT NULL DEFAULT 0 CHECK (units_fulfilled >= 0),
  facility_name TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'Meghalaya',
  district TEXT NOT NULL,
  city TEXT NOT NULL,
  required_date DATE NOT NULL,
  urgency TEXT NOT NULL DEFAULT 'urgent'
    CHECK (urgency IN ('critical', 'urgent', 'standard')),
  contact_instructions TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'partially_fulfilled', 'fulfilled', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_org_requests_active
  ON public.organization_requests (status, blood_group, state, district, city);

-- ============================================================================
-- 9. ORGANIZATION APPOINTMENTS / DONOR INTEREST (Option B)
-- ============================================================================
CREATE TABLE public.organization_appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
  donor_user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  preferred_date DATE NOT NULL,
  preferred_slot TEXT,
  visit_type TEXT NOT NULL DEFAULT 'appointment'
    CHECK (visit_type IN ('walk_in', 'appointment')),
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_org_appointments_org ON public.organization_appointments (organization_id, status, preferred_date);
CREATE INDEX idx_org_appointments_donor ON public.organization_appointments (donor_user_id, created_at DESC);

-- ============================================================================
-- 10. DONATION CAMPS (Option C)
-- ============================================================================
CREATE TABLE public.donation_camps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
  event_name TEXT NOT NULL,
  event_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  venue TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'Meghalaya',
  district TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT NOT NULL,
  description TEXT NOT NULL,
  registration_requirements TEXT,
  contact_info TEXT NOT NULL,
  max_slots INTEGER CHECK (max_slots IS NULL OR max_slots > 0),
  registration_deadline TIMESTAMPTZ,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  status TEXT NOT NULL DEFAULT 'upcoming'
    CHECK (status IN ('upcoming', 'ongoing', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_donation_camps_public ON public.donation_camps (status, state, district, event_date);

-- ============================================================================
-- 11. CAMP REGISTRATIONS
-- ============================================================================
CREATE TABLE public.camp_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  camp_id UUID NOT NULL REFERENCES public.donation_camps (id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'registered'
    CHECK (status IN ('registered', 'cancelled', 'attended', 'donation_recorded')),
  notes TEXT,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT camp_registrations_unique UNIQUE (camp_id, user_id)
);

CREATE INDEX idx_camp_registrations_camp ON public.camp_registrations (camp_id, status);
CREATE INDEX idx_camp_registrations_user ON public.camp_registrations (user_id, registered_at DESC);

-- ============================================================================
-- 12. DONATIONS (Core donation journey records across all 3 pathways)
-- ============================================================================
CREATE TABLE public.donations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  pathway TEXT NOT NULL CHECK (pathway IN ('individual', 'organization', 'camp')),
  request_id UUID REFERENCES public.blood_requests (id) ON DELETE SET NULL,
  organization_id UUID REFERENCES public.organizations (id) ON DELETE SET NULL,
  camp_id UUID REFERENCES public.donation_camps (id) ON DELETE SET NULL,
  recipient_user_id UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  blood_group TEXT NOT NULL
    CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  units INTEGER NOT NULL DEFAULT 1 CHECK (units >= 1 AND units <= 5),
  donation_date DATE NOT NULL DEFAULT CURRENT_DATE,
  facility_name TEXT,
  verification_status TEXT NOT NULL DEFAULT 'donor_reported'
    CHECK (verification_status IN (
      'recipient_reported',
      'donor_reported',
      'both_confirmed',
      'organization_verified',
      'disputed',
      'admin_reviewed'
    )),
  thank_you_message TEXT,
  thank_you_sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_donations_donor ON public.donations (donor_user_id, donation_date DESC);
CREATE INDEX idx_donations_request ON public.donations (request_id);
CREATE INDEX idx_donations_org ON public.donations (organization_id);
CREATE INDEX idx_donations_status ON public.donations (verification_status);

-- ============================================================================
-- 13. DONATION CONFIRMATIONS (Audit trail of confirmations & disputes)
-- ============================================================================
CREATE TABLE public.donation_confirmations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donation_id UUID NOT NULL REFERENCES public.donations (id) ON DELETE CASCADE,
  actor_user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  actor_role TEXT NOT NULL CHECK (actor_role IN ('recipient', 'donor', 'organization', 'admin')),
  confirmation_type TEXT NOT NULL CHECK (confirmation_type IN ('confirmed', 'disputed', 'verified', 'admin_resolved')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_donation_confirmations_donation ON public.donation_confirmations (donation_id, created_at DESC);

-- ============================================================================
-- 14. DONATION HISTORY (Consent-aware public contribution summary, zero PII)
-- ============================================================================
CREATE TABLE public.donation_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donation_id UUID NOT NULL UNIQUE REFERENCES public.donations (id) ON DELETE CASCADE,
  donor_user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  contribution_type TEXT NOT NULL CHECK (contribution_type IN ('individual', 'hospital', 'camp')),
  donation_date DATE NOT NULL,
  verification_status TEXT NOT NULL,
  is_verified_by_org BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_donation_history_donor ON public.donation_history (donor_user_id, donation_date DESC);

-- ============================================================================
-- 15. NOTIFICATIONS (Simple in-app notifications)
-- ============================================================================
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON public.notifications (user_id, is_read, created_at DESC);

-- ============================================================================
-- 16. USER REPORTS (Abuse, dispute, suspicious request reports)
-- ============================================================================
CREATE TABLE public.user_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('user', 'donor', 'request', 'organization', 'donation', 'camp')),
  target_id UUID NOT NULL,
  reason TEXT NOT NULL,
  details TEXT,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'under_review', 'resolved', 'dismissed')),
  admin_notes TEXT,
  resolved_by UUID REFERENCES public.profiles (id),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_reports_status ON public.user_reports (status, created_at DESC);

-- ============================================================================
-- 17. CONTACT ACCESS LOGS (Audit trail + rate limiting for contact reveals)
-- ============================================================================
CREATE TABLE public.contact_access_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  viewer_user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  target_user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  context_type TEXT NOT NULL
    CHECK (context_type IN ('donor_profile', 'blood_request', 'request_response', 'organization_appointment')),
  context_id UUID NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('phone', 'whatsapp')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_contact_access_logs_viewer ON public.contact_access_logs (viewer_user_id, created_at DESC);

-- ============================================================================
-- 18. ADMIN AUDIT LOGS (Sensitive administrative actions log)
-- ============================================================================
CREATE TABLE public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id UUID,
  details JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_admin_audit_logs_created ON public.admin_audit_logs (created_at DESC);

-- ============================================================================
-- TRIGGERS: updated_at & role/account_status protection
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_donor_profiles_updated_at BEFORE UPDATE ON public.donor_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_blood_requests_updated_at BEFORE UPDATE ON public.blood_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_request_responses_updated_at BEFORE UPDATE ON public.request_responses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_organizations_updated_at BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_donation_centers_updated_at BEFORE UPDATE ON public.donation_centers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_organization_requests_updated_at BEFORE UPDATE ON public.organization_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_organization_appointments_updated_at BEFORE UPDATE ON public.organization_appointments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_donation_camps_updated_at BEFORE UPDATE ON public.donation_camps
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_camp_registrations_updated_at BEFORE UPDATE ON public.camp_registrations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_donations_updated_at BEFORE UPDATE ON public.donations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent normal users from promoting themselves to super_admin or unsuspending themselves
CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_is_admin BOOLEAN;
BEGIN
  -- Allow postgres/service_role or internal triggers (when auth.uid() is NULL in SQL editor/migrations)
  IF auth.uid() IS NULL OR current_setting('role', TRUE) = 'service_role' THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'super_admin' AND account_status = 'active'
  ) INTO caller_is_admin;

  IF NOT caller_is_admin THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      -- Allow initial transition from individual -> organization only during org registration if desired,
      -- NEVER allow setting role = 'super_admin'
      IF NEW.role = 'super_admin' THEN
        RAISE EXCEPTION 'Unauthorized role escalation';
      END IF;
    END IF;
    IF NEW.account_status IS DISTINCT FROM OLD.account_status THEN
      RAISE EXCEPTION 'Unauthorized account_status modification';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_profile_sensitive_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_sensitive_columns();
