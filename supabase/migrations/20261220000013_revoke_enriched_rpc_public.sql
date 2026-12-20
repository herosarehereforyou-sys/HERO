-- Revoke default PUBLIC execute privileges on remaining authenticated-only enrichment RPCs (013)

REVOKE ALL ON FUNCTION public.get_my_donations_enriched() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_donations_enriched() TO authenticated;

REVOKE ALL ON FUNCTION public.get_requester_responses_enriched(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_requester_responses_enriched(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.get_org_appointments_enriched(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_org_appointments_enriched(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.get_org_camp_registrations_enriched(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_org_camp_registrations_enriched(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.get_org_donations_enriched(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_org_donations_enriched(UUID) TO authenticated;
