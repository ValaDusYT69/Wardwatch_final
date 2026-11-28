# WardWatch implementation and database pre-flight status

## Local implementation

- Next.js 16 App Router, Supabase SSR integration, role-aware pages and API handlers are present.
- Citizen report submission, detail, profile, notification and reopening flows are present.
- Admin report verification/rejection/assignment/reopening and authority/department/user/analytics/audit views are present.
- Super Admin, Admin and Citizen Authority-application workspaces, routes and APIs are implemented locally. Role changes are performed through database RPCs rather than direct profile edits.
- Authority assignment acceptance, work start, media upload and resolution submission are present.
- Report media uses a private bucket configuration, Storage policies and short-lived signed previews in checked-in code.
- The seed script contains departments, wards and categories and creates no account.

## Static database audit

All nine migration files were reviewed in filename order, followed by `supabase/seed.sql`. Historical migration `20261128181000_authority_applications_and_role_management.sql` is restored exactly to `HEAD`; required follow-on changes are in the additive `20261128230400_hierarchical_role_management.sql`. No remote migration ledger was queried, so the deployed migration state is unknown. No `.env.local` values were read. No remote project was contacted, no SQL was executed, no database objects or production data were changed, and there was no deployment or GitHub push.

### Remediation implemented locally; not applied to a database

1. Owner-only, one-time `bootstrap_first_admin(uuid)` checks SQL Editor `session_user`, takes an advisory transaction lock, confirms there are no Admins and validates the existing Auth profile. The profile trigger permits only its transaction-local bootstrap marker; no app endpoint or API-role grant is added.
2. `admin_approve_resolution(uuid)` locks and validates the exact submission, associated assignment and report, checks awaiting-review/current status, and rejects superseded submissions. It updates only the exact pending submission.
3. Approval rejects both submitter and assigned authority IDs, independent of the current role.
4. Migration `20261128170000_critical_database_security.sql` forces the bucket private and sets a 5 MiB limit plus JPEG/PNG/WebP restrictions without deleting objects. It replaces only named WardWatch Storage policies.
5. Media metadata insertion now verifies Storage object existence, documented `owner_id` ownership, report/uploader path shape, status and permitted media kind through a narrow security-definer predicate (avoiding Storage RLS hiding the just-uploaded object). Storage reads are Admin-only or authorized through report metadata, not uploader ownership alone.
6. An insert trigger creates one initial `SUBMITTED` history entry; the existing update trigger handles later transitions.
7. Admin review-start transitions `SUBMITTED → UNDER_REVIEW`; a database allowlist now rejects unsupported transitions.
8. RPC execution and table privileges are narrowed. Notification updates are limited to `read_at`; workflow notifications and audit entries were added for missing events.
9. `SUPER_ADMIN` was added in a separate enum migration. Owner-only bootstrap functions, Super Admin-gated appointment/revocation RPCs, application submission/review/resubmission RPCs, pinned search paths, and an append-only audit history are implemented in migrations; the forward migration remains unverified against PostgreSQL.
10. Super Admins can use existing Admin workflow RPCs through `assert_admin()`/`is_admin()`. Only the Super Admin role can appoint or revoke Admins; Citizens can only become Authorities through Admin review and an explicitly selected final department. Forward migration `20261128230400` backfills the new approved-department column for existing approved applications and replaces the obsolete three-argument review RPC.
11. New Super Admin and Authority application routes use database-backed data and strict API role checks. Public registration continues to create Citizens; no fake Admin or Authority accounts are created.
12. The legacy account-status RPC is revoked from API roles until an account deactivation workflow can also enforce inactive-account access restrictions.

The initial migration was also changed to cast `auth.uid()` to text for the documented Storage `owner_id` column. This is necessary for clean installs; do not rerun modified initial DDL against a project that already recorded it.

Further findings, exact migration inventory, grants/policy verification SQL, setup instructions, and test procedures are in [SUPABASE_SETUP_AND_TEST.md](./SUPABASE_SETUP_AND_TEST.md).

## Migration and seed status

The clean-install order is migrations `20261128120000` through `20261128170000`, then `20261128180000_add_super_admin_role.sql`, unchanged historical migration `20261128181000_authority_applications_and_role_management.sql`, and forward migration `20261128230400_hierarchical_role_management.sql`, followed by `seed.sql`. For an existing database, verify its migration ledger and apply only missing migrations; never replay the historical migration.

No migrations were applied during this review. They are one-time SQL files; migration 1600 drops/recreates a media-kind constraint, migration 1700 updates the bucket configuration and replaces WardWatch-named policies, and migration 1800 must commit before 1810 references the new enum value. Run first in a disposable project, review each result, and do not blindly rerun after partial failure.

## Workflow/security findings

- Admin role checks and database RPC checks protect verification, rejection, assignment and resolution decisions. Approval validates the exact current submission and prevents self-approval.
- Assignment RPCs require the current AUTHORITY role and matching assignment; RLS removes access when an account is no longer an authority.
- First Admin requires the one-time owner-only SQL Editor function and only works when no Admin exists. First Super Admin bootstrap separately requires an existing active Admin and fails if a Super Admin already exists.
- Authority applications require server-side validation and RPC submission; direct authenticated table writes are revoked. Admin approval records the final department and promotes the applicant in the same transaction. Rejections/information requests require review reasons; Citizens may correct and resubmit rejected applications.
- Admin appointments and revocations are checked inside the database RPC, audited, notified and stored in appointment history. A profile delete guard protects the last Super Admin.
- Super Admin and Authority application functionality depends on migrations 1800, 1810 and 2304 being manually applied in order. The currently deployed database still has only `CITIZEN`, `ADMIN` and `AUTHORITY`; no live migration status was queried.
- Workflow RPCs lock stateful rows and perform status change, history, audit and notifications in one database transaction.
- `REJECTED` is terminal; supported workflow transitions are explicitly checked. `UNDER_REVIEW` can now be entered through an Admin RPC/API.
- Storage access depends on private-bucket and owner/path policies; bucket and policy state must still be verified in the target project.
- Table/function grants are narrowed in migration 1700; no anon workflow RPC grants are retained.

## Local validation

Final local validation after the role feature:

- `npm.cmd run lint` — passed.
- `npx.cmd tsc --noEmit` — passed.
- `npm.cmd run test` — passed, 10 test files / 44 tests. Database-contract cases are static source checks, not live Postgres/RLS tests.
- `npm.cmd run test:e2e` — passed, 19 Playwright tests; its production build succeeded. Browser coverage includes public-page behavior and unauthenticated route protection, not authenticated role workflows.
- `npm.cmd run build` — passed separately.

Migrations were reviewed statically but were not parsed or executed by PostgreSQL. There are no local PostgreSQL parser/server tools available in this environment. No live database, Storage, RLS, or authenticated workflow verification is claimed.

## UI modernization audit

- Node.js 24.18.0 and npm 11.16.0 satisfy the requested modern runtime.
- Supabase CLI 3.4.0 is installed locally and `supabase/config.jsonc` is present.
- No CLI login, project link, migration status, remote schema inspection, migration repair or database push was performed.
- Reusable design tokens, polished public navigation, landing page, split-layout auth pages, dashboard shell, responsive mobile workspace navigation, citizen dashboard, authority dashboard, admin dashboard, and About page have been implemented.
- Existing authentication, role routes, report APIs, workflow RPC calls, private media, signed URLs and notification components were preserved.

The UI redesign now extends through report list/detail pages, authority task list/detail pages, citizen profile/notifications, reset-password, and the Admin authority/department/user/analytics/audit routes.

Role hierarchy status:
- Local application code now recognizes `SUPER_ADMIN`; public registration still creates `CITIZEN`.
- Super Admin and Authority application routes/RPC calls are implemented, but the migrations remain undeployed. Do not deploy the changed application against the current role enum/schema before applying and verifying all migrations in the intended environment.
- Google PKCE callback and Google auth buttons are implemented; live OAuth provider setup remains manual.

Database automation status:
- Supabase CLI is installed locally and pinned as `supabase` 3.4.0.
- `supabase/config.jsonc` exists; existing migrations and seed remain preserved.
- Docker 29.9.3 is available, but the local Supabase stack is not running.
- No remote login, project link, migration history query, repair, push or SQL execution occurred.
- Remote migration reconciliation remains explicitly unapproved.
- Safe package scripts for CLI version, local and linked migration status, linked type generation, local migration inspection and linked dry-run preview are present.

UI and browser status:
- Public landing, auth, dashboard, report, authority task, profile, notification, and management routes received a premium first implementation pass.
- Working report search/status filtering and active dashboard navigation are implemented.
- Playwright Chromium is installed and 19 local browser tests pass. These cover public pages, Google button presence, validation, mobile overflow, runtime/hydration errors, map assets, and unauthenticated route blocking; they do not cover live authenticated roles or database workflows.

Final local validation:
- `npm.cmd run lint` — passed.
- `npx.cmd tsc --noEmit` — passed.
- `npm.cmd run test` — 44 tests passed across 10 test files.
- `npm.cmd run build` — passed.
- `npm.cmd run test:e2e` — 19 Playwright tests passed.

Citizen report submission workflow:
- Preserved the existing Leaflet click and marker behavior and added draggable-marker latitude/longitude updates.
- Added required JPEG/PNG/WebP photographs, 5 MB validation, previews, removal and upload progress.
- The report API saves selected latitude/longitude with the existing report fields.
- Initial evidence uploads use `<report-id>/<user-id>/<uuid>.<jpg|png|webp>` in `report-media`.
- `report_media` stores `INITIAL`, the report ID, storage path and authenticated uploader ID.
- Photograph failures keep the user on the form and report an incomplete submission rather than success.
- Exact recent duplicate submissions reuse the existing report to avoid accidental duplicate report rows.
- Citizen and Admin report details display the selected location and authorized signed photographs.
- Live Storage upload and cross-account verification remain dependent on a configured disposable project.

## Required manual actions

1. Reconcile migration history, then apply migrations `20261128120000` through `20261128230400` in order to a disposable project first; inspect every result.
2. In SQL Editor, verify `session_user = 'postgres'`, select the existing registered user by email, and call `bootstrap_first_admin('<uuid>'::uuid)` exactly once.
3. Verify the bucket is private with its file-size/MIME limits and inspect all policies, including any pre-existing ones. The migration deliberately leaves unrelated policies untouched.
4. Seed lookup data and configure Auth Site URL/redirect allow-list.
5. Perform the documented cross-account RLS, stale-resolution, self-approval, Storage ownership and full workflow tests using regular user sessions, not SQL Editor owner context.
6. Complete Google Cloud/Supabase OAuth provider configuration and test a real callback.
7. Execute the owner-only first-Super-Admin bootstrap exactly once after verifying an existing active Admin profile.

No live integration, hosted migration, or deployment is claimed.
