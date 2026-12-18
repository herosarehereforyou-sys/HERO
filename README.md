# HERO — Be Someone's Hero

**One Donation. One Connection. A Difference That Matters.**

HERO is a community-based blood donation coordination platform built with **Next.js (App Router + TypeScript)**, **Tailwind CSS**, and **Supabase (PostgreSQL, Auth, Row Level Security, Storage)**, operating in **Meghalaya, India** with a database-driven location model structured so additional Indian states can be added later.

> **Important Scope Notice:** HERO is a coordination network only. It does not require Google Maps or any external map billing. It is not a blood bank, hospital management system, medical testing platform, blood-selling marketplace, or emergency dispatch service. Medical screening, compatibility testing, collection, and safety remain solely the responsibility of licensed healthcare professionals and authorized facilities.

---

## Architecture Overview

HERO operates as **one integrated Next.js application** serving four interfaces:

1. **Public Website (`/`)**: Donor search (`/find-donors`), three donation pathways (`/donate`), verified hospitals & blood banks directory (`/organizations`), donation camps (`/camps`), active blood requests (`/blood-requests`), and policy/safety pages.
2. **Individual User Dashboard (`/dashboard/*`)**: Unified account supporting donating blood (Individual / Organization / Camp), requesting blood for self/family/friends, managing donor profile & privacy consents, tracking camp registrations, confirming received donations with thank-you notes, and viewing verified appreciation.
3. **Organization Portal (`/organization/*`)**: Separate registration (`/organization/register`) with private verification document upload, admin-gated verification workflow, voluntary donor acceptance toggle (`/organization/donations`), facility blood requirements (`/organization/requests`), donation camps (`/organization/camps`), donor interest (`/organization/donors`), and facility donation records (`/organization/records`).
4. **Central Admin Panel (`/admin/*`)**: Single Super Admin governance interface for organization approvals/rejections/suspensions, user suspensions, request/camp moderation, donation dispute review, user reports, database location management, and audit logs.

---

## 1. Prerequisites & Installation

- **Node.js** 20+ (verified on v24.22.3)
- **npm** 10+
- **Supabase CLI** (`brew install supabase/tap/supabase` on macOS, or `npm install supabase --save-dev`)

Install project dependencies:

```bash
cd HERO
npm install
```

---

## 2. Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Configure the values in `.env.local`:

| Variable | Visibility | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL (`https://qfmwumwwavnbkqmrmmpf.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Supabase publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Optional privileged key for permanent Auth deletion (`supabase.auth.admin.deleteUser`) and cross-user system notifications |
| `NEXT_PUBLIC_SITE_URL` | Public | Base site URL (`http://localhost:3000` locally, production domain on Vercel) |

Never prefix private keys with `NEXT_PUBLIC_` and never commit `.env.local` (already ignored by `.gitignore`).

---

## 3. Running Locally

Start the development server:

```bash
npm run dev
```

Or run the production build locally:

```bash
npm run build
npm run start
```

Open `http://localhost:3000`.

---

## 4. Database Migrations (Supabase CLI)

Migrations are located in `supabase/migrations/`:

1. `20261217000001_initial_schema.sql` — 18 normalized tables, constraints, indexes, and role-escalation triggers.
2. `20261217000002_rls_and_functions.sql` — Strict Row Level Security policies, private `verification-documents` storage bucket policies, `handle_new_user()` auth trigger, and `SECURITY DEFINER` RPCs for privacy-safe public discovery, contact reveal auditing, and atomic donation confirmations.
3. `20261217000003_seed_locations.sql` — Official Meghalaya districts (all 12 districts) and primary towns.
4. `20261217000004_meghalaya_locations_and_address_fields.sql` — Incremental update adding `landmark` and `postal_code` fields, map-free public RPCs, and flexible case-insensitive city matching.
5. `20261218000005_table_grants.sql` — Explicit PostgreSQL 17 table/sequence `GRANT` statements for `anon` and `authenticated` roles alongside RLS.

To link and push migrations to the remote Supabase project (`qfmwumwwavnbkqmrmmpf`):

```bash
# 1. Authenticate Supabase CLI interactively in your terminal
supabase login

# 2. Link this directory to the remote project
supabase link --project-ref qfmwumwwavnbkqmrmmpf

# 3. Inspect diff / review migrations before pushing
supabase db push --dry-run

# 4. Apply migrations after reviewing
supabase db push
```

To promote an initial Super Admin account after registering a user in Supabase Auth, run in the Supabase SQL Editor:

```sql
UPDATE public.profiles
SET role = 'super_admin'
WHERE email = 'admin@example.com';
```

---

## 5. Coordination via WhatsApp (+91)

HERO intentionally avoids in-app chat and external Map APIs. Authorized users coordinate via direct phone call (`tel:+91...`) or WhatsApp click-to-chat (`https://wa.me/91XXXXXXXXXX?text=...`) with prefilled contextual messages for individual blood requests, hospital/blood bank visits, and donation camps, allowing users to share hospital addresses or live locations manually inside WhatsApp.

---

## 6. Deploying on Vercel

1. Push the `HERO/` repository to GitHub.
2. Import the repository in Vercel (set Root Directory to `HERO` if `HERO/` is a subfolder).
3. Configure environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`).
4. Deploy and add your production Vercel URL to Supabase Authentication Redirect URLs.

---

## 7. Running Verification Checks

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
```
