# WardWatch Supabase Setup and Test Guide

> **Existing-project setup warning:** This file is historical migration/schema review material, not the setup procedure for the owner's shared hosted project. For local application setup, use `README.md` and the existing project URL. Do not follow instructions here to create a project, execute SQL, apply or repair migrations, seed data, or run remote database commands for this setup.

## Pre-flight result

The official Supabase CLI is installed locally as a pinned npm development dependency (3.4.0). No `.env.local` contents were inspected or printed.

The Supabase CLI confirmed that the linked target is `wardwatch-test` (`wndjhoiuwrgwydauttte`). The CLI labels its environment `production`; treat it as a production-grade database despite the project name. The separate `wardwatch` project (`tggmvdkailbkvaernnvz`) was not targeted.

Read-only inspection confirmed `public.authority_applications`, `public.authority_application_history`, `bootstrap_first_super_admin(uuid)`, and the four-argument `review_authority_application` are absent. The live `user_role` enum contains only `CITIZEN`, `ADMIN`, and `AUTHORITY`; there are zero existing Super Admin profiles. `supabase backups list` returned no backups and reports PITR disabled. Therefore no migrations or other remote modifications were performed. The dry-run plan contains five migrations; see Remote reconciliation status below.

## Migration execution order

Apply these files in this exact order, once, in a disposable Supabase project first:

1. `supabase/migrations/20261128120000_initial_schema.sql`
2. `supabase/migrations/20261128130000_workflow_operations.sql`
3. `supabase/migrations/20261128140000_admin_management_policies.sql`
4. `supabase/migrations/20261128150000_report_media_policies.sql`
5. `supabase/migrations/20261128160000_completion_policies.sql`
6. `supabase/migrations/20261128170000_critical_database_security.sql`
7. `supabase/migrations/20261128180000_add_super_admin_role.sql`
8. `supabase/migrations/20261128181000_authority_applications_and_role_management.sql`
9. `supabase/migrations/20261128230400_hierarchical_role_management.sql`
10. `supabase/migrations/20261129000000_authority_appointment_management.sql`
11. `supabase/migrations/20261129010000_citizen_account_management_and_report_messages.sql`
12. `supabase/seed.sql`

For the verified linked project, migrations `20261128120000` through `20261128170000` are applied. The five pending files are `20261128180000`, `20261128181000`, `20261128230400`, `20261129000000`, and `20261129010000`. A read-only dry run listed exactly these five and no seeds or roles. `supabase backups list` returned an empty backup list with PITR disabled, so the required restorable-backup prerequisite is not met. Stop before any remote migration until an operator creates and verifies a restorable backup; then recheck the project reference, backup, schema, and migration ledger. Never replay a version already recorded as applied.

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

The linked project reference was verified before every remote CLI operation. Read-only inspection confirmed:

- Applied: `20261128120000` through `20261128170000`.
- Pending: `20261128180000`, `20261128181000`, `20261128230400`, `20261129000000`, and `20261129010000`.
- `public.authority_applications` and `public.authority_application_history` are absent.
- `bootstrap_first_super_admin(uuid)` and `review_authority_application(uuid,text,text,uuid)` are absent.
- The role enum has no `SUPER_ADMIN` value and the database has zero Super Admin profiles.
- No physical backup is available and PITR is disabled.

The exact non-applying preview was run as:

```powershell
npx.cmd supabase db push --dry-run --skip-vault --remote=wndjhoiuwrgwydauttte
```

It listed only the five pending migrations above. The backup prerequisite failed, so applying them is blocked. Do not run `db push`, migration repair, seed, or direct DDL/DML until a restorable backup is verified. Once unblocked, recheck all facts and use the migration runner only.

### SQL Editor procedure

1. Create a Supabase project intended for testing, not production.
2. Open **SQL Editor** in the Supabase Dashboard and create a new query.
3. Paste and run the complete contents of migration 1. Confirm it completes successfully.
4. Repeat in order through migrations 2–10. Run migration 7 by itself and confirm it is committed before migration 8 references the new enum value. Stop on any error; do not skip a failed migration or blindly rerun a partially applied file.
5. Run `supabase/seed.sql` after all migrations succeed.
6. Follow the first-admin and first-Super-Admin procedure below only in the intended environment.
7. Run the read-only verification queries below.

The migration files are ordered one-time DDL, not a migration runner: the initial migration creates enums, tables, triggers and policies without `IF NOT EXISTS`; re-running it is not safe. Migration `20261128160000_completion_policies.sql` drops and recreates the `report_media_kind_check` constraint. The new security migration updates only the `report-media` bucket configuration and replaces WardWatch's explicitly named policies; it does not delete Storage objects or drop unrelated policies.

The initial migration was corrected to compare Supabase's documented `storage.objects.owner_id` text field with `auth.uid()::text`. This source change is necessary for clean installs against the documented schema. If an environment already applied the old initial migration, do not rerun or edit its recorded history; reconcile the actual schema and migration history before any hosted action. The three role-management migrations are additive except for the isolated enum extension; none may be applied until the prior schema is verified.

## Static migration and schema findings

### Objects defined

- Enums: `public.user_role` (`CITIZEN`, `ADMIN`, `AUTHORITY`, then `SUPER_ADMIN` in migration 1800), `public.report_status` (12 statuses), and `public.priority` (`LOW`, `NORMAL`, `HIGH`, `CRITICAL`).
- Tables: `profiles`, `wards`, `departments`, `categories`, `reports`, `report_media`, `assignments`, `resolution_submissions`, `status_history`, `notifications`, `audit_logs`, `authority_applications`, `authority_application_history`, `admin_appointment_history`, and `authority_appointment_history`.
- UUID primary keys and foreign keys are present. Report references are unique. Report coordinates, title/description length, and media `kind` have checks. Unique constraints exist for department/ward/category names, ward codes, and assignment-per-report.
- Indexes explicitly created: report citizen/date, report status, assignment authority, notification recipient/date. Consider indexes on high-volume `report_media.report_id`, `resolution_submissions.report_id`, and `status_history.report_id` after measuring.
- Triggers: auth-user profile creation; report status history and `updated_at`; profile role/department-change guard; update timestamps for profiles, departments, categories and wards; application and Authority appointment history capture; and a delete guard preventing removal of the final Super Admin. `assignments.updated_at` and `resolution_submissions.updated_at` have no update trigger.
- RLS is enabled on all application tables in the initial migration. Additional policies are added in migrations 4 and 5.

### Column and relationship inventory

- `departments`: `id`, `name`, `description`, `created_at`, `updated_at`.
- `wards`: `id`, `name`, `code`, `created_at`, `updated_at`.
- `categories`: `id`, `name`, `description`, `suggested_department_id`, `created_at`, `updated_at`.
- `profiles`: auth-user `id`, `full_name`, `role`, `department_id`, `phone`, `avatar_url`, `is_active`, `created_at`, `updated_at`. `id` references `auth.users`; `department_id` references `departments`.
- `reports`: `id`, `reference_number`, `title`, `description`, `citizen_id`, `category_id`, `ward_id`, `status`, `priority`, `latitude`, `longitude`, `address`, `review_remarks`, `created_at`, `updated_at`. Citizen/category/ward columns reference their corresponding tables.
- `report_media`: `id`, `report_id`, `storage_path`, `kind`, `uploaded_by`, `created_at`. Report and uploader IDs reference `reports` and `profiles`.
- `assignments`: `id`, `report_id`, `authority_id`, `department_id`, `assigned_by`, `accepted_at`, `started_at`, `created_at`, `updated_at`. Report, authority, department and assigner references are foreign keys; report_id is unique, so at most one assignment row per report.
- `resolution_submissions`: `id`, `report_id`, `assignment_id`, `description`, `submitted_by`, `reviewed_by`, `review_remarks`, `approved_at`, `created_at`, `updated_at`. Report, assignment, submitter and reviewer references are foreign keys. The schema does not constrain `assignment_id` to belong to the same `report_id`; the current RPC supplies matching values.
- `status_history`: `id`, `report_id`, `from_status`, `to_status`, `changed_by`, `remarks`, `created_at`.
- `notifications`: `id`, `recipient_id`, `title`, `body`, `href`, `read_at`, `created_at`.
- `audit_logs`: `id`, `actor_id`, `action`, `entity_type`, `entity_id`, `metadata`, `created_at`.
- `authority_applications`: applicant profile reference, organization, designation, official email, contact, requested department, ward/jurisdiction, justification, status and review fields, plus the final approved department.
- `authority_application_history`: append-only snapshots of application submissions, edits, decisions and status changes.
- `admin_appointment_history`: append-only appointment/revocation events with actor and target identity snapshots.
- `authority_appointment_history`: append-only Authority appointment, reassignment, and revocation events with actor and department snapshots.

### Function/RPC inventory

The workflow migration defines `transition_report`, `audit_event`, `notify_user`, `admin_verify_report`, `admin_reject_report`, `admin_assign_report`, `authority_accept_assignment`, `authority_start_work`, `authority_submit_resolution`, `admin_approve_resolution`, `admin_request_revision`, `citizen_request_reopening`, and `admin_approve_reopening`. The completion migration adds `admin_reject_reopening`. The role migrations add `is_super_admin`, `is_active_profile`, `bootstrap_first_super_admin`, `submit_authority_application`, `resubmit_authority_application`, `review_authority_application`, `appoint_admin`, `revoke_admin`, and `set_account_status`. Migration 2900 adds `admin_reassign_authority`, `admin_revoke_authority`, `admin_reassign_authority_assignment`, and tightens `admin_assign_report` to require an active Authority in the selected department.

The app's RPC parameter names match the SQL signatures for those calls (`p_report_id`, `p_remarks`, `p_authority_id`, `p_department_id`, `p_assignment_id`, `p_description`, and `p_resolution_id`). `admin_start_report_review(p_report_id uuid)` is exposed through `/api/reports/[reportId]/start-review`. Resolution approval continues to pass the exact `resolutionId` in the path. The new Authority management RPCs are `admin_reassign_authority(uuid, uuid)`, `admin_revoke_authority(uuid)`, and `admin_reassign_authority_assignment(uuid, uuid, uuid)`. Return types in SQL are `public.reports`, `public.assignments`, `public.profiles`, `public.authority_applications`, or `void` for internal audit/notification helpers. The app expects mutation RPC results as JSON data.

The remediation migration sets `search_path=pg_catalog, public` on workflow and trigger functions; application relation references remain schema-qualified. Sensitive workflow RPCs are revoked from `PUBLIC`, `anon`, and `service_role` and explicitly granted to `authenticated`, with role and ownership checks in each function. The bootstrap function is executable only by its database owner. Table privileges are revoked from `PUBLIC`/`anon`/`authenticated` and the required authenticated operations are re-granted narrowly.

### Super Admin and Authority application security (static review; not live-verified)

- `SUPER_ADMIN` is introduced in its own migration so PostgreSQL commits the enum value before the next migration uses it. Public registration still creates the schema-default `CITIZEN`; no role metadata is accepted from registration.
- `is_admin()` includes active `ADMIN` and `SUPER_ADMIN` profiles. The final `assert_admin()` delegates to that helper so Super Admins can use existing administrative RPCs. App/API checks allow Super Admin through Admin routes, while Super Admin appointment endpoints remain strict-role checks.
- `appoint_admin(uuid)` only promotes an existing active `CITIZEN`; `revoke_admin(uuid)` only changes an `ADMIN` to `CITIZEN`. Both are SECURITY DEFINER with pinned search paths, require `is_super_admin()`, write appointment history, write audit records and notify the affected account in the same transaction. Their execution is granted only to `authenticated`, and the database functions independently recheck permissions and target state.
- `bootstrap_first_super_admin(uuid)` is a separate, one-time, SQL-Editor/database-owner-only procedure. It only promotes an existing active `ADMIN`, verifies that no Super Admin exists, is transaction-locked, and has no EXECUTE grant for `PUBLIC`, `anon`, `authenticated`, or `service_role`.
- The profile guard only permits role/department changes through the bootstrap, application-review, or Super Admin appointment operations. The delete trigger serializes deletion checks and rejects deleting the final `SUPER_ADMIN`. The account-status RPC is not executable by API roles until an account deactivation workflow also enforces inactive-account access restrictions.
- The forward migration adds `approved_department_id`, backfills existing approved applications from the previously approved `department_id`, and replaces the old three-argument review RPC with the four-argument final-department signature. It removes the obsolete direct-write application policies and restores read-only authenticated table grants.
- Citizens submit or resubmit through SECURITY DEFINER RPCs. Authenticated table access is read-only; direct application INSERT/UPDATE is revoked. Review decisions require Admin, meaningful review remarks for rejection/information requests, an explicit final department for approval, current pending status, and a different reviewer. Approval and profile promotion are one transaction; failed promotion rolls back the decision, history, audit and notification.
- Approval assigns the selected final `department_id` to the applicant profile. Existing report-assignment RPC validation still checks the target Authority role and department in PostgreSQL; filtering the UI list is not the security boundary.
- `authority_application_history` is readable only by the applicant or an Admin/Super Admin. `admin_appointment_history` is readable only by Super Admin. Both are write-only to database functions/triggers for API roles.
- `authority_appointment_history` is readable by Admin/Super Admin and the affected Authority. Department reassignment and revocation fail while the Authority has active assignments. Admins can transfer an active assignment to another active, departmental Authority first; report status remains unchanged and both affected Authorities and the Citizen are notified.
- The Admin Authority directory includes current active/inactive Authority profiles and previously revoked Authority appointments; revoked profile records remain read-only in the directory with their appointment/application history.

These are source-level contracts only. Confirm all function owners, `proconfig`, ACLs, RLS policies and trigger behavior in a disposable project before considering a live rollout.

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
- The seed creates no users or roles. Department/category rows upsert by unique name; ward rows use `ON CONFLICT DO NOTHING`, so a conflicting ward name or code is safely left untouched rather than failing or overwriting an unrelated row. Reruns do not create duplicate lookup records.
- `reports.reference_number` has a unique constraint, but its 6-hex-character suffix can collide; a collision safely fails the insert rather than silently duplicating the reference.

## Seed data

Run `supabase/seed.sql` only after all schema migrations succeed. It inserts five departments, five wards and five categories with department links. It creates no users and no role accounts. Department/category upserts refresh their known seed values; ward conflicts are ignored to avoid overwriting a row that conflicts by either unique name or code.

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

## First ADMIN and Super Admin bootstrap

After migrations 1810 and 2304, the profile schema is `public.profiles(id uuid primary key references auth.users(id), full_name, role public.user_role, department_id, phone, avatar_url, is_active, created_at, updated_at)`. The auth trigger creates an active `CITIZEN` profile. There is no email column in `profiles`.

Find an existing registered user's profile using a read-only query:

```sql
select p.id, u.email, p.full_name, p.role, p.department_id
from public.profiles as p
join auth.users as u on u.id = p.id
where lower(u.email) = lower('EXISTING-REGISTERED-EMAIL');
```

After all migrations through `20261129010000_citizen_account_management_and_report_messages.sql` have been applied and verified in a disposable project:

1. For a fresh installation only, register the first operator through Supabase Auth so the `auth_profile_created` trigger creates a Citizen profile.
2. In SQL Editor, check `select session_user, current_user;`. Continue only if `session_user` is `postgres`.
3. Use the existing authenticated Admin account or a verified account identity. Resolve its exact UUID with the read-only lookup query above; never guess or use an unverified email.
4. On a fresh installation only, if there is no existing `ADMIN`, call the owner-only first-Admin function with that exact UUID:

```sql
select public.bootstrap_first_admin('EXISTING-AUTH-USER-UUID'::uuid);
```

This first function only works while no profile has role `ADMIN`. For the requested existing-Admin bootstrap, do not call `bootstrap_first_admin`. Verify that the exact target is an active `ADMIN` before using the Super Admin bootstrap below.

5. Promote the verified first Admin to the first Super Admin using the separate owner-only, one-time function:

```sql
select public.bootstrap_first_super_admin('EXISTING-AUTH-USER-UUID'::uuid);
```

`bootstrap_first_super_admin(uuid)` only accepts an existing active `ADMIN` profile, takes an advisory transaction lock, rejects if any `SUPER_ADMIN` already exists, uses the database trigger's transaction-local authorization marker, writes an audit event, and notifies the account. Its EXECUTE privilege is revoked from `PUBLIC`, `anon`, `authenticated`, and `service_role`; it is not exposed as an API or UI action. The function itself requires SQL Editor `session_user = 'postgres'`. Do not modify roles directly, disable the profile trigger, set the authorization marker manually, or rerun a bootstrap after a Super Admin exists. Both bootstrap functions fail closed if SQL Editor is not operating as the database owner.

After bootstrap, the Super Admin can appoint additional existing active Citizens through `/super-admin/admins`. Ordinary Admins cannot use that route or the appointment RPC. Authority accounts are created only after an Admin approves a Citizen's application and selects the final department.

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

The callback exchanges the PKCE code, loads the database profile, then redirects `SUPER_ADMIN`, `ADMIN`, `AUTHORITY`, or `CITIZEN` to the corresponding dashboard. Google metadata and user-supplied role values are never used for role assignment. Google sign-up profiles are created as `CITIZEN` by the existing auth profile trigger.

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

-- Role and application state counts
select role, count(*) as profile_count
from public.profiles
group by role
order by role;

select status, count(*) as application_count
from public.authority_applications
group by status
order by status;

-- Recent appointment and application history
select action, target_name, actor_name, created_at
from public.admin_appointment_history
order by created_at desc
limit 50;

select application_id, event, from_status, to_status, changed_by, created_at
from public.authority_application_history
order by created_at desc
limit 50;

select action, target_name, actor_name, previous_department_id, department_id, created_at
from public.authority_appointment_history
order by created_at desc
limit 50;
```

Do not treat an SQL Editor query run as `postgres` as an RLS test: owner/service roles may bypass RLS.

## Citizen and Authority test accounts

After all migrations have been applied and verified in a disposable project:

1. Register ordinary users through `/register`; every new account should receive a `CITIZEN` profile regardless of user or OAuth metadata. Use separate accounts for the first Super Admin bootstrap, Citizen report owner, cross-citizen access test, and Authority applicant.
2. For this existing project, complete only the first-Super-Admin SQL Editor bootstrap above, using the verified existing Admin identity. Do not run first-Admin bootstrap or insert/update a profile role directly.
3. Use the Super Admin workspace to appoint an existing Citizen account as a regular Admin. Confirm the new Admin appears in `/super-admin/admins` and both the actor/target activity records are present.
4. As a different Citizen, submit the form at `/citizen/authority-application` using a real configured department and ward. The Citizen's account stays `CITIZEN` while the application is pending or rejected.
5. As an Admin, review the application at `/admin/authority-applications`, enter a final department, and approve. Confirm the database sets that exact `department_id` and the directory/assignment workflow recognizes the Authority. Also test rejection and resubmission with reviewer remarks.
6. Use a separate browser profile/private window for each account so cookies do not get mixed.
7. Keep test accounts and uploaded data in a disposable Supabase project. Never put service-role keys in browser tests.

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
13. Confirm no public registration metadata, direct profile update, or ordinary Admin RPC can create an `ADMIN` or `SUPER_ADMIN` profile.
14. Confirm only a Super Admin can appoint an existing active Citizen or revoke an Admin; test self-promotion, duplicate appointment, pending-Authority-application conflict, nonexistent user, inactive Citizen, and ordinary Admin attempts through both API and RPC.
15. Confirm an ordinary Admin is denied `/super-admin/*`, `/api/super-admin/*`, `appoint_admin`, and `revoke_admin`; a Super Admin can access normal `/admin/*` pages and Admin workflow RPCs.
16. Confirm applicants can read only their own application/history and cannot directly insert, alter status, alter review remarks, or change profile role/department. Rejection leaves the applicant a Citizen; resubmission returns the application to pending.
17. Confirm approval requires an explicit existing final department and meaningful rejection/information-request remarks. Verify an approved application, profile department, audit event, history entry, and applicant notification are created atomically.
18. Confirm the application-history and Admin-appointment-history tables are read-only to authenticated clients and visible only to the intended applicant/Admin or Super Admin.
19. With at least two Super Admins in the disposable project, attempt to delete one, then attempt to delete the final one; the final deletion must fail. Confirm authenticated, anonymous, and service-role RPC calls to `set_account_status` are denied.
20. As an Admin, transfer each active assignment to a different active Authority before attempting department reassignment or revocation. Verify the task status is unchanged, assignment department matches the new Authority, audit entry is recorded, and both Authorities plus the Citizen are notified.
21. Try direct profile role/department updates and direct writes to the appointment-history table as ordinary users; they must fail. Verify only Admin/Super Admin may call the Authority-management RPCs.
22. Verify an Authority from another department is excluded by the Admin selector and rejected by the assignment RPC even if a crafted API request supplies its ID.
23. As Admin, suspend and reactivate only Citizen accounts with a required reason. Verify status history, audit records, notifications, and preserved reports; attempts to target Admin/Super Admin/Authority must fail.
24. As report owner, assigned Authority, and Admin, send/receive messages. Verify sender identity/timestamp, notification delivery, and that unrelated Citizens/Authorities cannot read or insert messages for that report.

## End-to-end workflow

Run only in a disposable configured project after applying and verifying all migrations:

1. Complete both one-time database-owner bootstraps and appoint a regular Admin using the Super Admin workspace.
2. Register/login as a Citizen, submit an Authority application, and verify pending status/history.
3. As Admin, approve with a selected final department; verify that the applicant becomes an Authority, receives a notification, and appears in only the correct department.
4. Register/login as a second Citizen and create a pothole report with seeded category/ward, address, map point and initial image.
5. Confirm the returned reference number, own report detail, private image preview, and initial status.
6. Sign in as Admin or Super Admin, verify the report, and assign it to the test Authority in the matching department.
7. Sign in as the Authority, accept the assignment, start work, upload before/after evidence and submit a description.
8. As Admin or Super Admin, inspect evidence and approve. Confirm the Citizen's status changes to `RESOLVED` and notifications/history are correct.
9. Repeat with a revision request. Confirm the Authority can resubmit and verify that an Admin cannot approve a stale prior resolution ID or their own Authority resolution.
10. As Citizen, request reopening. As Admin or Super Admin, separately test approval (`REOPENED`) and rejection (`RESOLVED`).
11. Verify all unauthorized cross-account reads/writes listed above and inspect Super Admin appointment/application audit history.
12. Exchange a report message as Admin and Citizen, then verify the assigned Authority can participate while an unrelated user is denied.
13. Suspend/reactivate a Citizen with a reason and confirm account history/audit/notifications while the Citizen's reports remain intact.

The checked-in Vitest workflow-contract tests are static contract tests, not live Postgres/RLS integration tests. Local Playwright coverage only checks public routes and unauthenticated route protection; it does not provision/authenticate test accounts or verify live database workflows. Read-only schema metadata was inspected for `wardwatch-test`, but no live authenticated workflow/RLS test is claimed.
