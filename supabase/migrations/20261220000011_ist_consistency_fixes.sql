-- IST Timezone Consistency Fix for register_for_camp_atomic (011)
-- Ensures camp registration deadline/event_date checks use Asia/Kolkata date consistently
-- with is_camp_open_for_registration, list_public_camps, and /camps/[id] SSR page.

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
  v_today_ist DATE := (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE;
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

  IF v_camp.event_date < v_today_ist THEN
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
