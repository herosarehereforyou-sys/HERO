-- Rate-Limit RPC & Execute Privilege Hardening Migration (012)
-- Fixes:
-- 1. Hardens consume_rate_limit with auth.uid(), active user check, strict per-user bucket key allowlist, bounds, and REVOKE ALL FROM PUBLIC
-- 2. Revokes default PUBLIC execute privileges on authenticated-only SECURITY DEFINER RPCs

-- ============================================================================
-- 1. HARDEN consume_rate_limit (Prevents anon calls & cross-user bucket DoS)
-- ============================================================================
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
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := NOW();
  v_row public.rate_limit_buckets%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_user() THEN
    RETURN FALSE;
  END IF;

  IF p_key IS NULL OR p_limit <= 0 OR p_limit > 100 OR p_window_seconds <= 0 OR p_window_seconds > 86400 THEN
    RETURN FALSE;
  END IF;

  -- Strictly bind callers to their own rate-limit bucket prefixes
  IF p_key NOT IN (
    'blood-req:' || v_uid::TEXT,
    'org-appt:' || v_uid::TEXT,
    'org-donor-lookup:' || v_uid::TEXT,
    'report:' || v_uid::TEXT
  ) THEN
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

REVOKE ALL ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER) TO authenticated;

-- ============================================================================
-- 2. REVOKE DEFAULT PUBLIC EXECUTE PRIVILEGES ON AUTHENTICATED-ONLY RPCS
-- ============================================================================
REVOKE ALL ON FUNCTION public.record_donation_event(TEXT, UUID, UUID, UUID, UUID, UUID, INTEGER, DATE, TEXT, TEXT, TEXT, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_donation_event(TEXT, UUID, UUID, UUID, UUID, UUID, INTEGER, DATE, TEXT, TEXT, TEXT, TEXT, UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.register_for_camp_atomic(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_for_camp_atomic(UUID, TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.reveal_authorized_contact(TEXT, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reveal_authorized_contact(TEXT, UUID, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.deactivate_own_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.deactivate_own_account() TO authenticated;

REVOKE ALL ON FUNCTION public.get_my_camp_registrations() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_camp_registrations() TO authenticated;

REVOKE ALL ON FUNCTION public.get_my_org_appointments() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_org_appointments() TO authenticated;
