-- HERO Incremental Migration 009: Fix FOR UPDATE/LIMIT 1 syntax, Closed Request RLS/RPC Guards, Atomic Appointment Completion, and Org Requirements City Filter
-- Preserves all existing tables and data. Zero destructive operations.

-- ============================================================================
-- 1. PREVENT RE-OPENING WITHDRAWN RESPONSES ON CLOSED REQUESTS & PROTECT COMPLETED STATUS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.can_donor_update_response(
  p_response_id UUID,
  p_new_status TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old RECORD;
BEGIN
  SELECT status, request_id INTO v_old
  FROM public.request_responses
  WHERE id = p_response_id AND donor_user_id = auth.uid();

  IF v_old IS NULL THEN
    RETURN FALSE;
  END IF;

  -- Completed responses cannot be reverted or withdrawn by donor
  IF v_old.status = 'completed' THEN
    RETURN p_new_status = 'completed';
  END IF;

  -- Leaving status unchanged (e.g. toggling share_contact_consent on accepted) is allowed
  IF p_new_status = v_old.status THEN
    RETURN TRUE;
  END IF;

  IF p_new_status = 'withdrawn' THEN
    RETURN TRUE;
  END IF;

  IF p_new_status = 'interested' THEN
    RETURN public.can_respond_to_request(v_old.request_id);
  END IF;

  RETURN FALSE;
END;
$$;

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
          AND public.can_donor_update_response(id, status)
        )
      )
    )
  );

-- ============================================================================
-- 2. ADD CITY FILTER TO list_public_org_requirements
-- ============================================================================
DROP FUNCTION IF EXISTS public.list_public_org_requirements(TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.list_public_org_requirements(TEXT, TEXT, TEXT, TEXT);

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
    AND (p_city IS NULL OR p_city = '' OR LOWER(r.city) = LOWER(p_city))
  ORDER BY r.required_date ASC, r.created_at DESC
  LIMIT 100;
$$;

GRANT EXECUTE ON FUNCTION public.list_public_org_requirements(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

-- ============================================================================
-- 3. FIX record_donation_event (LIMIT 1 FOR UPDATE, closed-request checks, atomic appointment completion)
-- ============================================================================
DROP FUNCTION IF EXISTS public.record_donation_event(TEXT, UUID, UUID, UUID, UUID, UUID, INTEGER, DATE, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.record_donation_event(TEXT, UUID, UUID, UUID, UUID, UUID, INTEGER, DATE, TEXT, TEXT, TEXT, TEXT, UUID);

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
  p_blood_group TEXT DEFAULT NULL,
  p_appointment_id UUID DEFAULT NULL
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
  v_appt RECORD;
  v_camp RECORD;
  v_camp_reg RECORD;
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

    IF v_req.status IN ('cancelled', 'expired') THEN
      RAISE EXCEPTION 'Cannot confirm a donation on a cancelled or expired blood request';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.request_responses
      WHERE request_id = p_request_id AND donor_user_id = p_donor_user_id AND status <> 'withdrawn'
    ) THEN
      RAISE EXCEPTION 'Selected donor is not connected to this request';
    END IF;

    SELECT * INTO v_donation FROM public.donations
    WHERE request_id = p_request_id AND donor_user_id = p_donor_user_id
    LIMIT 1 FOR UPDATE;

    IF v_donation IS NOT NULL AND v_donation.verification_status <> 'donor_reported' THEN
      RAISE EXCEPTION 'Donation from this donor has already been confirmed or is under review';
    END IF;

    IF v_req.status = 'fulfilled' AND v_donation IS NULL THEN
      RAISE EXCEPTION 'This blood request is already marked fulfilled';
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

    SELECT * INTO v_req FROM public.blood_requests WHERE id = p_request_id FOR UPDATE;
    IF v_req IS NULL THEN
      RAISE EXCEPTION 'Blood request not found';
    END IF;

    IF v_req.status IN ('cancelled', 'expired') THEN
      RAISE EXCEPTION 'Cannot report a donation on a cancelled or expired blood request';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.request_responses
      WHERE request_id = p_request_id AND donor_user_id = v_actor AND status <> 'withdrawn'
    ) THEN
      RAISE EXCEPTION 'You must respond to this request before confirming donation';
    END IF;

    SELECT * INTO v_donation FROM public.donations
    WHERE request_id = p_request_id AND donor_user_id = v_actor
    LIMIT 1 FOR UPDATE;

    IF v_donation IS NOT NULL AND v_donation.verification_status <> 'recipient_reported' THEN
      RAISE EXCEPTION 'You have already submitted or finalized confirmation for this request';
    END IF;

    IF v_req.status = 'fulfilled' AND v_donation IS NULL THEN
      RAISE EXCEPTION 'This blood request is already marked fulfilled';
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

    IF p_camp_id IS NOT NULL THEN
      SELECT * INTO v_camp
      FROM public.donation_camps
      WHERE id = p_camp_id AND organization_id = p_organization_id
      FOR UPDATE;

      IF v_camp IS NULL THEN
        RAISE EXCEPTION 'Donation camp does not belong to your organization';
      END IF;
      IF v_camp.status = 'cancelled' THEN
        RAISE EXCEPTION 'Cannot record donations for a cancelled donation camp';
      END IF;

      SELECT * INTO v_camp_reg
      FROM public.camp_registrations
      WHERE camp_id = p_camp_id AND user_id = p_donor_user_id
      FOR UPDATE;

      IF v_camp_reg IS NOT NULL THEN
        IF v_camp_reg.status = 'cancelled' THEN
          RAISE EXCEPTION 'This donor cancelled their camp registration';
        END IF;
        IF v_camp_reg.status = 'donation_recorded' THEN
          RAISE EXCEPTION 'Camp donation has already been recorded for this donor';
        END IF;
      END IF;
    END IF;

    IF p_appointment_id IS NOT NULL THEN
      SELECT * INTO v_appt
      FROM public.organization_appointments
      WHERE id = p_appointment_id
        AND organization_id = p_organization_id
        AND donor_user_id = p_donor_user_id
      FOR UPDATE;

      IF v_appt IS NULL THEN
        RAISE EXCEPTION 'Matching appointment record not found';
      END IF;
      IF v_appt.status NOT IN ('pending', 'confirmed') THEN
        RAISE EXCEPTION 'Appointment has already been completed or cancelled';
      END IF;
    END IF;

    SELECT blood_group INTO v_blood_group FROM public.donor_profiles WHERE user_id = p_donor_user_id;
    IF p_blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') THEN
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

    IF p_appointment_id IS NOT NULL THEN
      UPDATE public.organization_appointments
      SET status = 'completed'
      WHERE id = p_appointment_id;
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
    UPDATE public.donation_history
    SET verification_status = v_new_status,
        is_verified_by_org = (v_new_status = 'organization_verified')
    WHERE donation_id = p_donation_id;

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

GRANT EXECUTE ON FUNCTION public.record_donation_event(TEXT, UUID, UUID, UUID, UUID, UUID, INTEGER, DATE, TEXT, TEXT, TEXT, TEXT, UUID) TO authenticated;
