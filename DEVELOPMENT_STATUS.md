# HERO — Development Status

**Last Updated:** 2026-12-17  
**Project Folder:** `HERO/`  
**Remote Supabase Project Ref:** `qfmwumwwavnbkqmrmmpf`

## Existing Features Preserved

- **Supabase & Google OAuth:** Preserved existing `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `/auth/callback` PKCE route, `GoogleLoginButton`, and live Google OAuth provider (`"google": true` verified via `/auth/v1/settings`).
- **Four Integrated Interfaces:** Public website (`/`), Individual Dashboard (`/dashboard/*`), Organization Portal (`/organization/*`), and Super Admin Panel (`/admin/*`).
- **All 18 Relational Tables & Security Controls:** Preserved existing migrations `001`–`003`, RLS policies, private `verification-documents` bucket, rate-limited & audited contact reveal (`/api/contacts/reveal`), and atomic donation confirmation RPC (`record_donation_event`).

## New Features & Updates Applied

1. **Google Maps Completely Removed:**
   - Deleted `src/lib/maps/google-maps.ts` and `src/components/common/MapLocationCard.tsx`.
   - Removed `latitude`/`longitude` inputs from organization registration, organization profile editor, camp creation, validation schemas, and API routes.
   - Removed `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` from `.env.example` and `README.md`.
   - Replaced map cards on blood request, organization, and camp detail pages with `AddressLocationCard` displaying full structured address, landmark, postal code, and the WhatsApp location-sharing note.
2. **Meghalaya-Only Location System:**
   - Fixed `State` to `Meghalaya` for the MVP in `LocationSelector` and enforced `state: 'Meghalaya'` in Zod schemas (`registerIndividualSchema`, `profileUpdateSchema`, `donorProfileSchema`, `bloodRequestSchema`, `organizationRegistrationSchema`, `orgBloodRequirementSchema`, `donationCampSchema`) while keeping `locations` table extensible for future Indian states.
   - Kept database-backed Meghalaya district dropdown (all 12 official districts) and upgraded `City/Town` to an editable text input with database `<datalist>` suggestions so users can enter any city or town in Meghalaya.
   - Added optional `landmark` and `postal_code` fields to blood requests, organizations, and donation camps.
3. **Contextual WhatsApp (+91) Coordination:**
   - Added `formatIndiaPhoneForWhatsapp`, `formatIndiaTelHref`, `buildContextualWhatsappMessage`, and `buildContextualWhatsappUrl` in `src/lib/utils/cn.ts` using `https://wa.me/91XXXXXXXXXX?text=...`.
   - Enabled contextual prefilled WhatsApp links across individual blood requests, requester-to-donor responses, donor profiles, verified organization pages, and donation camps, along with the guidance note: *"You can share your hospital address or current location directly through WhatsApp."*
4. **Donate, Organization, Dashboard & Appreciation Refinements:**
   - Updated Organization Voluntary Donor Acceptance settings to the 3 explicit choices (`Yes, walk-in donors accepted.`, `Yes, appointment required.`, `No, currently unavailable.`).
   - Added dedicated `/organization/records` route alongside `/organization/donors` so all 9 Organization Portal sections have explicit routes.
   - Added `Mark Completed` alongside `Cancel Camp` on `OrgCampsManagerClient`.
   - Updated Individual Dashboard sidebar links to expose all 3 donation pathways (`Donate to an Individual`, `Donate to an Organization`, `Donate at a Camp`), `Find Donors`, `Request Blood & My Requests`, `My Donor Responses`, `My Donations & History`, `Appreciation`, `Notifications`, and `Profile Settings`.
   - Updated donation status labels (`Recipient-confirmed (Self-reported)`, `Donor-confirmed (Self-reported)`, `Both parties confirmed (Self-reported)`, `Organization-verified`) and added the appreciation banner: *"Thank you for being someone's HERO. Your contribution made a difference."*

## Database Changes & Remote Deployment Status

- **Pushed & Verified on Remote (`qfmwumwwavnbkqmrmmpf`):**
  - `20261217000001_initial_schema.sql` — 18 normalized tables, constraints, triggers, and `protect_profile_sensitive_columns`.
  - `20261217000002_rls_and_functions.sql` — RLS policies (with recursion-safe `SECURITY DEFINER` helpers `is_request_owner` / `has_responded_to_request` and hardened `profiles_owner_insert`), private `verification-documents` storage bucket, `handle_new_user()`, and safe RPCs.
  - `20261217000003_seed_locations.sql` — All 12 official Meghalaya districts and 27 towns seeded.
  - `20261217000004_meghalaya_locations_and_address_fields.sql` — `landmark` and `postal_code` fields + map-free public RPCs with case-insensitive city matching.
  - `20261218000005_table_grants.sql` — Explicit PostgreSQL 17 table/sequence `GRANT` statements for `anon` (public read-only tables) and `authenticated` (RLS-scoped tables).

## Verification Results

- **Authentication Check:** `/auth/v1/settings` confirmed `google: true` and `email: true`.
- **Live Remote Database Checks:** `supabase migration list --remote` confirmed all 5 migrations synced; `locations` REST API returned 27 Meghalaya entries across all 12 districts; `profiles` and `donor_profiles` denied anonymous table access (`42501`); public RPCs (`search_public_donors`, `list_public_organizations`, `list_public_blood_requests`, `list_public_camps`) returned HTTP 200.
- **Unit Tests (`npm test`):** Verified Meghalaya 12-district seed, Meghalaya-only state validation, `landmark`/`postal_code` schemas, rate limiter, and `+91` contextual WhatsApp URL generation.
- **Security Checks:** Unauthenticated requests to `/dashboard`, `/organization`, `/admin` redirect `307` to `/login`; unauthenticated `POST /api/*` routes return `401 Unauthorized`; zero Google Maps dependencies remain in `src/`.
- **Build & Lint:** `npx tsc --noEmit`, `npm run lint`, and `npm run build` all pass cleanly.

## Remaining Manual Configuration

1. Promote your initial Super Admin account in Supabase SQL Editor after registering your admin account (`UPDATE public.profiles SET role = 'super_admin' WHERE email = '...';`).
2. Optionally configure `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` (server-only) for permanent Auth account deletion and cross-user notifications.
