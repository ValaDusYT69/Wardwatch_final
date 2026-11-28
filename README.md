# WardWatch

WardWatch is a Next.js civic issue reporting and resolution platform using Supabase Auth, PostgreSQL, Storage, RLS and Leaflet.

## Installation

```powershell
npm.cmd ci
```

Set the following values in the root `.env.local` file:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Find both values in **Supabase Dashboard → Project Settings → API**. Use the Project URL and the Publishable key (or legacy `anon` key); never put a `service_role` or secret API key in frontend code. The `.env.local` file is ignored by Git.

For local email/password, password-recovery, and Google sign-in, set the Supabase project's **Authentication → URL Configuration** Site URL to `http://localhost:3000` and allow the local redirects `http://localhost:3000/auth/callback` and `http://localhost:3000/reset-password`. Google sign-in also requires the Google provider to be configured in **Authentication → Providers**. Database-backed features require the WardWatch schema, RLS policies, and private `report-media` Storage bucket to already exist; this setup does not apply migrations or change remote data.

The other `env(...)` references in `supabase/config.jsonc` are optional local Supabase CLI integrations (OpenAI Studio, S3-compatible settings, and provider secrets), not Next.js app runtime requirements.

## Supabase setup

The Supabase CLI is pinned as a local development dependency. The existing migrations and `seed.sql` are preserved.

```powershell
npm.cmd run db:cli
npm.cmd run db:status
npm.cmd run db:status:remote
npm.cmd run db:migrations
npm.cmd run db:push:dry
```

Remote CLI scripts require an explicit login and project link. They are not run automatically. Do not run `db:push:dry` or remote migration commands until the project reference and migration history are verified.

Six migrations were previously applied manually to the test project. A fresh migration reconciliation must inspect actual remote objects before any migration repair or push. Use the owner-only first-Admin procedure in `SUPABASE_SETUP_AND_TEST.md`; never replace it with a direct role update or public bootstrap API.

## Browser tests

```powershell
npm.cmd run test:e2e
```

The included Playwright suite covers public pages, browser validation, responsive overflow, and unauthenticated role-route blocking. It does not claim live authenticated or database integration.

## Local development

```powershell
npm.cmd run dev
```

Open `http://localhost:3000`.

## Validation

```powershell
npm.cmd run lint
npx.cmd next typegen
npx.cmd tsc --noEmit
npm.cmd run test
npm.cmd run build
```

Live Supabase integration and browser testing require configured environment variables and applied migrations.

## Role hierarchy

WardWatch uses database-profile roles:

- `ADMIN`: report and Authority application management
- `AUTHORITY`: approved departmental task work
- `CITIZEN`: public reports and Authority application requests
