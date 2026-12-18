-- HERO Development Seed Data (LOCAL DEVELOPMENT ONLY)
-- Clearly labeled development fixtures; never run blindly against production as real donor records.
-- Locations are already seeded in migration 20261217000003_seed_locations.sql.
-- To promote a local test account to Super Admin in development:
--   UPDATE public.profiles SET role = 'super_admin' WHERE email = 'your-admin@example.com';

SELECT 'HERO development seed loaded. Locations ready for Meghalaya (12 districts).' AS status;
