-- HERO Incremental Migration 005: Explicit Table & Sequence Grants for anon and authenticated
-- Required alongside Row Level Security policies on PostgreSQL 17 / Supabase Data API.
-- Never grants anon access to private tables (profiles, donor_profiles, blood_requests, organizations, logs).

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Public read-only tables (strictly filtered by RLS to active locations / approved organizations)
GRANT SELECT ON public.locations TO anon, authenticated;
GRANT SELECT ON public.organization_requests TO anon, authenticated;
GRANT SELECT ON public.donation_camps TO anon, authenticated;
GRANT SELECT ON public.donation_centers TO anon, authenticated;

-- Authenticated user operations (every table is protected by strict row-level security policies)
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
