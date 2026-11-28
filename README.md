# WardWatch

WardWatch is a Next.js civic issue reporting and resolution platform using Supabase Auth, PostgreSQL, Storage, RLS and Leaflet.

## Windows setup

Requirements: Node.js 20.9 or newer and npm. From PowerShell, open this repository:

```powershell
Set-Location C:\Users\user\Wardwatch
npm.cmd ci
```

Configure `.env.local` in the repository root with the owner's existing hosted project:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://wndjhoiuwrgwydauttte.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=enter-the-existing-owner-provided-publishable-key-here
```

If `.env.local` does not exist, copy the safe template with `Copy-Item .env.example .env.local`, then replace both values as needed. Do not overwrite an existing valid `.env.local`. Edit the key directly in the local file; do not paste it into chat, commit it, or use a service-role/secret key. The key must be the existing project's publishable key supplied by its owner.

This setup uses the existing shared hosted Supabase project only. Do not create a project or local database, run migrations, seed data, reset or repair migration history, or use the Supabase CLI's remote database commands. The `SUPABASE_SETUP_AND_TEST.md` file contains historical migration review material; its database-creation and migration procedures are not instructions for this setup.

## Authentication redirect URLs

In the existing project's Supabase Dashboard, open **Authentication → URL Configuration** and allow these local redirect URLs:

- `http://localhost:3000/auth/callback` (Google OAuth return to the app)
- `http://localhost:3000/reset-password` (password reset return)

If you use `127.0.0.1` instead of `localhost`, add `http://127.0.0.1:3000/auth/callback` and `http://127.0.0.1:3000/reset-password` too. If port 3000 is occupied and Next.js selects another port, add the same two URLs with that actual port. The Google provider's authorized redirect URI remains the hosted Supabase callback `https://wndjhoiuwrgwydauttte.supabase.co/auth/v1/callback`; do not change Google Cloud credentials as part of local setup.

## Run and validate

```powershell
npm.cmd run lint
npx.cmd next typegen
npx.cmd tsc --noEmit
npm.cmd run test
npm.cmd run build
npm.cmd run dev
```

Open the localhost URL printed by Next.js. The included automated tests cover application code and unauthenticated route behavior; they do not prove live login, report submission, map/photo upload, or role permissions. Those live checks require the owner's publishable key, configured Supabase Auth providers/redirects, and an authorized test account. Do not alter production data or the shared schema to perform them.

For browser tests, run `npm.cmd run test:e2e`.

## Role hierarchy

WardWatch uses database-profile roles:

- `ADMIN`: report and Authority application management
- `AUTHORITY`: approved departmental task work
- `CITIZEN`: public reports and Authority application requests
