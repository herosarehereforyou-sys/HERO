-- HERO Incremental Migration 006: Automatic In-App Notification on Donor Request Response
-- Ensures recipients always receive an in-app notification when a donor expresses interest,
-- even without SUPABASE_SERVICE_ROLE_KEY configured in the web server environment.

CREATE OR REPLACE FUNCTION public.notify_on_request_response()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req RECORD;
BEGIN
  IF NEW.status = 'interested' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'interested') THEN
    SELECT requester_id, blood_group, hospital_name
    INTO v_req
    FROM public.blood_requests
    WHERE id = NEW.request_id;

    IF v_req IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, type, title, body, link_url)
      VALUES (
        v_req.requester_id,
        'donor_interested',
        'A donor expressed interest in your blood request',
        'A donor offered to donate ' || v_req.blood_group || ' blood for ' || v_req.hospital_name || '. Review connected donors in My Requests.',
        '/dashboard/requests'
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_on_request_response ON public.request_responses;
CREATE TRIGGER trg_notify_on_request_response
  AFTER INSERT OR UPDATE ON public.request_responses
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_request_response();
