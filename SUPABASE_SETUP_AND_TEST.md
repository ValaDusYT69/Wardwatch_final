# WardWatch Supabase Setup and Test Guide

> **Existing-project setup warning:** This file is historical migration/schema review material, not the setup procedure for the owner's shared hosted project. For local application setup, use `README.md` and the existing project URL. Do not follow instructions here to create a project, execute SQL, apply or repair migrations, seed data, or run remote database commands for this setup.

## Pre-flight result

This is a static review of the checked-in migrations and application calls. No `.env.local` values were read, no remote Supabase project was contacted, and no SQL was executed.

The official Supabase CLI is now installed locally as a pinned npm development dependency (currently 3.4.0). Local CLI configuration exists at `supabase/config.jsonc`. No project is linked and no remote authentication, migration status, migration repair or push has been performed.

The new remediation is defined in `20261128170000_critical_database_security.sql`. It has **not** been applied or tested against a database. Apply it in a disposable Supabase project first, complete the manual checks below, then schedule live use. Never treat successful local tests as live RLS or Storage verification.

## Migration execution order

Apply these files in this exact order, once, in a disposable Supabase project first:

1. `supabase/migrations/20261128120000_initial_schema.sql`
2. `supabase/migrations/20261128130000_workflow_operations.sql`
3. `supabase/migrations/20261128140000_admin_management_policies.sql`
4. `supabase/migrations/20261128150000_report_media_policies.sql`
5. `supabase/migrations/20261128160000_completion_policies.sql`
6. `supabase/migrations/20261128170000_critical_database_security.sql`
7. `supabase/seed.sql`

## Supabase CLI workflow

The local package scripts are:

```powershell
npm.cmd run db:cli
npm.cmd run db:status
npm.cmd run db:migrations
npm.cmd run db:status:remote
npm.cmd run db:types
npm.cmd run db:push:dry
```

`db:status` and `db:migrations` are local-only inspection scripts and do not start the database or apply SQL. `db:status:remote`, `db:types`, and `db:push:dry` require an explicitly linked project and must be run only after login/link approval.

### Remote reconciliation status

No remote migration history or schema was inspected. The following remains required before any migration repair or push:

1. Explicitly authenticate the CLI with `npx supabase login`.
2. Link only the intended `wardwatch-test` project by its verified project reference.
3. Run `npx supabase migration list --linked`.
4. Inspect actual remote tables, columns, enums, constraints, triggers, functions, RLS policies, grants, buckets, and Storage policies.
5. Compare every local migration against the actual objects and remote history.
6. Present a reconciliation plan.
7. Obtain explicit approval before migration repair or dry-run push.
8. Present and approve the `db push --dry-run --linked` preview before any hosted change.

Do not repair migration history solely because a table or enum exists. Do not use `db reset --linked` or `db push` as a reconciliation shortcut.

### SQL Editor procedure

1. Create a Supabase project intended for testing, not production.
2. Open **SQL Editor** in the Supabase Dashboard and create a new query.
3. Paste and run the complete contents of migration 1. Confirm it completes successfully.
4. Repeat in order through migrations 2–6. Stop on any error; do not skip a failed migration or blindly rerun a partially applied file.
5. Before first-admin bootstrap, run `select session_user, current_user;` in SQL Editor and confirm the session user is `postgres`.
6. Follow the first-admin procedure below.
7. Run `supabase/seed.sql` after all migrations succeed.
8. Run the read-only verification queries below.

The migration files are ordered one-time DDL, not a migration runner: the initial migration creates enums, tables, triggers and policies without `IF NOT EXISTS`; re-running it is not safe. Migration `20261128160000_completion_policies.sql` drops and recreates the `report_media_kind_check` constraint. The new security migration updates only the `report-media` bucket configuration and replaces WardWatch's explicitly named policies; it does not delete Storage objects or drop unrelated policies.

The initial migration was corrected to compare Supabase's documented `storage.objects.owner_id` text field with `auth.uid()::text`. This source change is necessary for clean installs against the documented schema. If an environment already applied the old initial migration, do not rerun or edit its recorded history; apply the new migration and verify the resulting policies.

## Static migration and schema findings

### Objects defined

- Enums: `public.user_role` (`CITIZEN`, `ADMIN`, `AUTHORITY`), `public.report_status` (12 statuses), and `public.priority` (`LOW`, `NORMAL`, `HIGH`, `CRITICAL`).
- Tables: `profiles`, `wards`, `departments`, `categories`, `reports`, `report_media`, `assignments`, `resolution_submissions`, `status_history`, `notifications`, and `audit_logs`.
- UUID primary keys and foreign keys are present. Report references are unique. Report coordinates, title/description length, and media `kind` have checks. Unique constraints exist for department/ward/category names, ward codes, and assignment-per-report.
- Indexes explicitly created: report citizen/date, report status, assignment authority, notification recipient/date. Consider indexes on high-volume `report_media.report_id`, `resolution_submissions.report_id`, and `status_history.report_id` after measuring.
- Triggers: auth-user profile creation; report status history and `updated_at`; profile role/department-change guard; update timestamps for profiles, departments, categories and wards. `assignments.updated_at` and `resolution_submissions.updated_at` have no update trigger.
- RLS is enabled on all application tables in the initial migration. Additional policies are added in migrations 4 and 5.

### Column and relationship inventory

- `departments`: `id`, `name`, `description`, `created_at`, `updated_at`.
- `wards`: `id`, `name`, `code`, `created_at`, `updated_at`.
- `categories`: `id`, `name`, `description`, `suggested_department_id`, `created_at`, `updated_at`.
- `profiles`: auth-user `id`, `full_name`, `role`, `department_id`, `phone`, `avatar_url`, `created_at`, `updated_at`. `id` references `auth.users`; `department_id` references `departments`.
- `reports`: `id`, `reference_number`, `title`, `description`, `citizen_id`, `category_id`, `ward_id`, `status`, `priority`, `latitude`, `longitude`, `address`, `review_remarks`, `created_at`, `updated_at`. Citizen/category/ward columns reference their corresponding tables.
- `report_media`: `id`, `report_id`, `storage_path`, `kind`, `uploaded_by`, `created_at`. Report and uploader IDs reference `reports` and `profiles`.
- `assignments`: `id`, `report_id`, `authority_id`, `department_id`, `assigned_by`, `accepted_at`, `started_at`, `created_at`, `updated_at`. Report, authority, department and assigner references are foreign keys; report_id is unique, so at most one assignment row per report.
- `resolution_submissions`: `id`, `report_id`, `assignment_id`, `description`, `submitted_by`, `reviewed_by`, `review_remarks`, `approved_at`, `created_at`, `updated_at`. Report, assignment, submitter and reviewer references are foreign keys. The schema does not constrain `assignment_id` to belong to the same `report_id`; the current RPC supplies matching values.
- `status_history`: `id`, `report_id`, `from_status`, `to_status`, `changed_by`, `remarks`, `created_at`.
- `notifications`: `id`, `recipient_id`, `title`, `body`, `href`, `read_at`, `created_at`.
- `audit_logs`: `id`, `actor_id`, `action`, `entity_type`, `entity_id`, `metadata`, `created_at`.

### Function/RPC inventory

The workflow migration defines `transition_report`, `audit_event`, `notify_user`, `admin_verify_report`, `admin_reject_report`, `admin_assign_report`, `authority_accept_assignment`, `authority_start_work`, `authority_submit_resolution`, `admin_approve_resolution`, `admin_request_revision`, `citizen_request_reopening`, and `admin_approve_reopening`. The completion migration adds `admin_reject_reopening`.

The app's RPC parameter names match the SQL signatures for those calls (`p_report_id`, `p_remarks`, `p_authority_id`, `p_department_id`, `p_assignment_id`, `p_description`, and `p_resolution_id`). `admin_start_report_review(p_report_id uuid)` is exposed through `/api/reports/[reportId]/start-review`. Resolution approval continues to pass the exact `resolutionId` in the path. Return types in SQL are `public.reports`, `public.assignments`, `public.resolution_submissions`, or `void` for internal audit/notification helpers. The app expects the mutation RPC results as JSON data.

The remediation migration sets `search_path=pg_catalog, public` on workflow and trigger functions; application relation references remain schema-qualified. Sensitive workflow RPCs are revoked from `PUBLIC`, `anon`, and `service_role` and explicitly granted to `authenticated`, with role and ownership checks in each function. The bootstrap function is executable only by its database owner. Table privileges are revoked from `PUBLIC`/`anon`/`authenticated` and the required authenticated operations are re-granted narrowly.

### Security fixes in the new migration (static review; not live-verified)

1. The owner-only `bootstrap_first_admin(uuid)` requires the SQL Editor session user to be `postgres`, serializes calls with an advisory transaction lock, checks that no Admin exists, validates the target auth user/profile, and relies on a transaction-local trigger marker. Its EXECUTE privilege is revoked from API roles; there is no bootstrap route.
2. `admin_approve_resolution(uuid)` locks the exact resolution, assignment and report, checks relationship consistency, awaiting-review fields, current report status, and that no newer submission exists. It updates only the exact pending resolution. Approval and status transition/audit/notifications run in one transaction.
3. Approval rejects when the Admin is either the submitting user or assigned authority, even after role changes.
4. Migration upsert forces `report-media` private and sets the supported 5 MiB and JPEG/PNG/WebP restrictions without deleting objects. It replaces only WardWatch's named Storage read/insert policies.
5. `report_media_insert` verifies the referenced object exists in `report-media`, its `owner_id` matches the authenticated user, the object path matches report/uploader IDs, and the media kind/status is permitted.
6. An insert trigger creates one initial history entry for the inserted report; the existing update trigger continues to record subsequent changes.
7. `admin_start_report_review` implements `SUBMITTED → UNDER_REVIEW`. `transition_report` now enforces the explicit status transition matrix; `REJECTED` is terminal.
8. Notifications are emitted for review start, assignment, acceptance, work start, resolution submit/review, revision, and reopening events. Notification table grants permit recipients to update only `read_at`.

The corrected `owner_id` type is based on the [Supabase Storage schema](https://supabase.com/docs/guides/storage/schema/design) and [Storage access-control documentation](https://supabase.com/docs/guides/storage/security/access-control). The target project still needs manual verification for legacy policies and actual bucket state.

### Other security and correctness findings

- The new SQL has not been applied to any database. Verify all permissions, triggers and policies after migration in a disposable project.
- Unknown legacy Storage policies are intentionally not dropped by the migration. Since permissive policies combine with OR, inspect them manually and remove only policies confirmed to be overbroad.
- Storage reads are limited to Admins and users related to the report through metadata (the citizen owner or currently assigned Authority). Uploader ownership alone does not grant lasting read access. Signed URLs are created with a 300-second expiry by the client and no public URL helper was found. A signed URL is a bearer URL for its lifetime; protect it accordingly.
- The seed is repeatable for the normal initial data set. `ON CONFLICT` targets department name, ward code, and category name. If a ward's seeded name already exists under a different code, the ward upsert may still violate the separate unique name constraint.
- `reports.reference_number` has a unique constraint, but its 6-hex-character suffix can collide; a collision safely fails the insert rather than silently duplicating the reference.

## Seed data

Run `supabase/seed.sql` only after all schema migrations succeed. It inserts five departments, five wards and five categories with department links. It creates no users and no ADMIN account. Rerunning it updates the matching seed rows.

## Private Storage verification

In the Supabase Dashboard, open **Storage → Buckets → report-media** and verify **Public bucket** is disabled. Also inspect `storage.objects` policies and ensure there are no older broad policies (including policies from previous experiments) that permit public reads. The migration creates path/role-restricted object insertion, Admin reads, and related-report reads. PostgreSQL policies are permissive by default: policies combine with OR, so one older broad policy can defeat these restrictions.

Run the read-only SQL:

```sql
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'report-media';

select column_name, data_type
from information_schema.columns
where table_schema = 'storage' and table_name = 'objects'
  and column_name in ('bucket_id', 'name', 'owner_id');

select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where (schemaname = 'storage' and tablename = 'objects')
   or (schemaname = 'public' and tablename = 'report_media')
order by schemaname, tablename, policyname;
```

The bucket query must return one row with `public = false`. Review every returned policy, not only the names introduced by these migrations. Do not use `getPublicUrl()` or public bucket links for report evidence. The checked-in gallery uses `createSignedUrl(..., 300)` and relies on Storage SELECT authorization.

## First ADMIN bootstrap

The actual profile schema is `public.profiles(id uuid primary key references auth.users(id), full_name, role public.user_role, department_id, phone, avatar_url, created_at, updated_at)`. The auth trigger creates a `CITIZEN` profile. There is no email column in `profiles`.

Find an existing registered user's profile using a read-only query:

```sql
select p.id, u.email, p.full_name, p.role, p.department_id
from public.profiles as p
join auth.users as u on u.id = p.id
where lower(u.email) = lower('EXISTING-REGISTERED-EMAIL');
```

After migration `20261128170000_critical_database_security.sql` has been applied to the intended project:

1. Register the account through Supabase Auth so the `auth_profile_created` trigger creates its Citizen profile.
2. In SQL Editor, check `select session_user, current_user;`. Continue only if `session_user` is `postgres`.
3. Run the lookup query above and carefully verify the target email and UUID.
4. Call the owner-only function with that exact UUID:

```sql
select public.bootstrap_first_admin('EXISTING-AUTH-USER-UUID'::uuid);
```

The function only works while no profile has role `ADMIN`. It is not granted to `anon`, `authenticated`, or `service_role`; no API is created. It does not disable the trigger and the transaction-local marker is cleared before return. It creates an audit record. If the `session_user` check does not show `postgres`, stop and use the project's documented database-owner process; do not change the function check or bypass the trigger.

Once the first administrator exists, authority promotion is available through the Admin-only authority-management API.

## Auth redirect configuration

In **Authentication → URL Configuration**, set the project's Site URL to the deployed origin and add the exact recovery redirect `${SITE_ORIGIN}/reset-password` to the redirect allow list. For local testing, add `http://localhost:3000/reset-password`. The password reset request uses the current browser origin and the `/reset-password` route.

### Google OAuth configuration

Google OAuth requires manual external configuration. The application does not contain or require the Google Client Secret.

1. Create a Google Cloud project.
2. Configure the OAuth consent screen and add the support email/application details.
3. Create a **Web application** OAuth 2.0 Client ID.
4. Add `http://127.0.0.1:3000` and `http://localhost:3000` as authorized JavaScript origins for local testing.
5. In the Google client, add the official Supabase Auth callback:
   `https://<project-ref>.supabase.co/auth/v1/callback`
6. In Supabase Dashboard → Authentication → Providers → Google, enable Google and enter the Google Client ID and Client Secret.
7. In Supabase Dashboard → Authentication → URL Configuration, add:
   - `http://127.0.0.1:3000/auth/callback`
   - `http://localhost:3000/auth/callback`
   - the deployed application origin plus `/auth/callback`
8. Set the Site URL to the correct local or production origin.

The callback exchanges the PKCE code, loads the database profile, then redirects `ADMIN`, `AUTHORITY`, or `CITIZEN` to the corresponding dashboard. Google metadata and user-supplied role values are never used for role assignment. Google sign-up profiles are created as `CITIZEN` by the existing auth profile trigger.

Live Google OAuth has not been verified until the provider is configured and a real callback test succeeds.

## Read-only database verification queries

These queries inspect schema metadata only; they do not alter objects.

```sql
-- Tables and columns
select table_name, ordinal_position, column_name, data_type, udt_name, is_nullable
from information_schema.columns
where table_schema = 'public'
order by table_name, ordinal_position;

-- Constraints and foreign keys
select conrelid::regclass as table_name, conname, contype, pg_get_constraintdef(oid) as definition
from pg_constraint
where connamespace = 'public'::regnamespace
order by conrelid::regclass::text, conname;

-- Enums
select t.typname as enum_name, e.enumsortorder, e.enumlabel
from pg_type t
join pg_enum e on e.enumtypid = t.oid
join pg_namespace n on n.oid = t.typnamespace
where n.nspname = 'public'
order by t.typname, e.enumsortorder;

-- Indexes
select schemaname, tablename, indexname, indexdef
from pg_indexes
where schemaname = 'public'
order by tablename, indexname;

-- Triggers
select event_object_table, trigger_name, action_timing, event_manipulation, action_statement
from information_schema.triggers
where trigger_schema = 'public' or event_object_schema = 'auth'
order by event_object_schema, event_object_table, trigger_name;

-- RLS enabled and forced state
select n.nspname as schema_name, c.relname as table_name,
       c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by c.relname;

-- Policies
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, policyname;

-- Application functions, definitions and security configuration
select n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) as arguments,
       pg_get_function_result(p.oid) as result_type, p.prosecdef as security_definer,
       p.proconfig as function_settings, pg_get_userbyid(p.proowner) as owner,
       p.proacl as privileges
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
order by p.proname, arguments;

-- Effective relation grants; compare with the application roles in use
select grantee, table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee in ('anon', 'authenticated', 'service_role')
order by grantee, table_name, privilege_type;
```

Do not treat an SQL Editor query run as `postgres` as an RLS test: owner/service roles may bypass RLS.

## Citizen and Authority test accounts

After all migrations have been applied and verified in a disposable project:

1. Register two ordinary users through `/register`; both should receive `CITIZEN` profiles from the auth trigger. Use one as the report owner and the second for cross-citizen access tests.
2. Sign in as the first Admin and promote a dedicated test user to `AUTHORITY` with the Admin authority-management operation, assigning a seeded department. Do not make a public registration form for Admin or Authority.
3. Use a separate browser profile/private window for each account so cookies do not get mixed.
4. Keep test accounts and uploaded data in a disposable Supabase project. Never put service-role keys in browser tests.

## RLS security test cases

Use the application with ordinary authenticated user sessions and the publishable key. Do not run these as `postgres` or `service_role`.

1. Anonymous user cannot read private reports, `report_media`, assignments, resolution submissions, status history, notifications, or audit logs.
2. Citizen A can create and read their own report; Citizen B cannot read it via the page, API, or Supabase client.
3. Citizen A cannot insert a report with another `citizen_id`, insert a non-`SUBMITTED` report, update status, or change their role/department.
4. Citizen A cannot mark Citizen B's notification as read, read Citizen B's notification, or modify another profile.
5. Authority A can only list assigned tasks and read related evidence. Authority B cannot read Authority A's assignment, report, resolution, or media.
6. Authority cannot verify/reject/assign a report, approve a resolution, request a reopening decision, or set a report status directly.
7. Admin can verify/reject and assign a verified report. Attempting an assignment with an authority outside the selected department must fail.
8. A Citizen cannot access an Admin API; an Authority cannot access an Admin API; all report transitions still fail if called directly through PostgREST with an unauthorized role.
9. Signed image URL creation fails for unrelated users. An authorized signed URL stops working after its short expiry. Confirm no public URL is used.
10. Test metadata insertion against a path owned by a different account and a nonexistent path; both should be rejected. Confirm citizen upload accepts only `INITIAL` on their own `SUBMITTED` report and authority evidence only for their assigned in-progress report.
11. Confirm an ordinary Citizen/Authority cannot invoke `bootstrap_first_admin`; confirm database-owner invocation succeeds once and a second invocation fails. Do not disable the trigger.
12. Attempt approval with a stale resolution ID and with the assigned authority promoted to Admin; both calls must fail without changing status/history/notifications.

## End-to-end workflow

Run only in a disposable configured project after applying and verifying migration 1700:

1. Register/login as a Citizen.
2. Create a pothole report with seeded category/ward, address, map point and initial image.
3. Confirm the returned reference number, own report detail, private image preview, and initial status.
4. Sign in as Admin, verify the report, and assign it to the test authority in the matching department.
5. Sign in as the Authority, accept the assignment, start work, upload before/after evidence and submit a description.
6. As Admin, inspect evidence and approve. Confirm the citizen's status changes to `RESOLVED` and notifications/history are correct.
7. Repeat with a revision request. Confirm the Authority can resubmit and verify that the Admin cannot approve a stale prior resolution ID.
8. As Citizen, request reopening. As Admin, separately test approval (`REOPENED`) and rejection (`RESOLVED`).
9. Verify all unauthorized cross-account reads/writes listed above.

The checked-in Vitest workflow-contract tests are static contract tests, not live Postgres/RLS integration tests. No Playwright browser run or live Supabase test is claimed by this document.
