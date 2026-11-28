import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const roleMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261128181000_authority_applications_and_role_management.sql"),
  "utf8",
);
const historyMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261128230400_hierarchical_role_management.sql"),
  "utf8",
);
const enumMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261128180000_add_super_admin_role.sql"),
  "utf8",
);
const citizenRoute = readFileSync(
  resolve(process.cwd(), "src/app/api/authority-applications/me/route.ts"),
  "utf8",
);
const reviewRoute = readFileSync(
  resolve(process.cwd(), "src/app/api/admin/authority-applications/[applicationId]/review/route.ts"),
  "utf8",
);
const appointmentRoute = readFileSync(
  resolve(process.cwd(), "src/app/api/super-admin/users/[id]/route.ts"),
  "utf8",
);

describe("hierarchical role and Authority application migration contract (static; not live Postgres tests)", () => {
  it("adds the new enum value in an earlier, isolated migration", () => {
    expect(enumMigration).toMatch(/alter type public\.user_role add value if not exists 'SUPER_ADMIN'/i);
    expect(roleMigration).toMatch(/role = 'SUPER_ADMIN'/i);
  });

  it("prevents direct application writes and pins database function search paths", () => {
    expect(historyMigration).toMatch(/revoke all on public\.authority_applications from public, anon, authenticated/i);
    expect(historyMigration).toMatch(/grant select on public\.authority_applications to authenticated/i);
    expect(historyMigration).toMatch(/drop policy if exists authority_applications_insert/i);
    expect(historyMigration).toMatch(/drop policy if exists authority_applications_applicant_update/i);
    expect(historyMigration).toMatch(/revoke all on function public\.submit_authority_application[\s\S]*?from public, anon, service_role/i);
    expect(historyMigration).toMatch(/revoke all on function public\.review_authority_application[\s\S]*?from public, anon, service_role/i);
    expect(historyMigration).toMatch(/set search_path = pg_catalog, public/i);
    expect(historyMigration).toMatch(/revoke all on function public\.appoint_admin\(uuid\)\s+from public, anon, service_role/i);
  });

  it("requires an explicit final department and uses it when the application grants Authority role", () => {
    expect(historyMigration).toMatch(/add column if not exists approved_department_id uuid references public\.departments/i);
    expect(historyMigration).toMatch(/set approved_department_id = department_id[\s\S]*?where status = 'APPROVED'[\s\S]*?approved_department_id is null/i);
    expect(historyMigration).toMatch(/p_final_department_id uuid default null/i);
    expect(historyMigration).toMatch(/p_final_department_id is null/i);
    expect(historyMigration).toMatch(/approved_department_id = p_final_department_id/i);
    expect(historyMigration).toMatch(/department_id = application\.approved_department_id/i);
    expect(historyMigration).toMatch(/a\.approved_department_id = new\.department_id/i);
    expect(historyMigration).toMatch(/drop function if exists public\.review_authority_application\(uuid, text, text\)/i);
    expect(reviewRoute).toMatch(/p_final_department_id:\s*input\.finalDepartmentId/);
  });

  it("restricts Admin appointments and revocations to Super Admin and records each operation", () => {
    expect(historyMigration).toMatch(/if not public\.is_super_admin\(\)[\s\S]*?Only Super Admin can appoint Admin accounts/i);
    expect(historyMigration).toMatch(/if not public\.is_super_admin\(\)[\s\S]*?Only Super Admin can revoke Admin accounts/i);
    expect(historyMigration).toMatch(/insert into public\.admin_appointment_history/i);
    expect(historyMigration).toMatch(/audit_event\('ADMIN_APPOINTED'/i);
    expect(historyMigration).toMatch(/audit_event\('ADMIN_REVOKED'/i);
    expect(historyMigration).toMatch(/pg_advisory_xact_lock\(20261128, 3\)/i);
    expect(historyMigration).toMatch(/The last Super Admin cannot be deleted/i);
    expect(historyMigration).toMatch(/revoke all on function public\.set_account_status\(uuid, boolean\)\s+from public, anon, authenticated, service_role/i);
    expect(roleMigration).toMatch(/session_user <> 'postgres'/i);
    expect(roleMigration).toMatch(/revoke all on function public\.bootstrap_first_super_admin\(uuid\)\s+from public, anon, authenticated, service_role/i);
    expect(historyMigration).toMatch(/admin_appointment_history_super_admin_read[\s\S]*?using \(public\.is_super_admin\(\)\)/i);
    expect(appointmentRoute).toMatch(/profile\.role !== "SUPER_ADMIN"/);
    expect(appointmentRoute).toMatch(/rpc\("appoint_admin"/);
  });

  it("keeps applicant status changes and decisions inside trusted RPC calls", () => {
    expect(citizenRoute).toMatch(/rpc\("submit_authority_application"/);
    expect(citizenRoute).toMatch(/rpc\("resubmit_authority_application"/);
    expect(historyMigration).toMatch(/after insert or update on public\.authority_applications/i);
    expect(historyMigration).toMatch(/resubmit_authority_application[\s\S]*?role = 'CITIZEN' and p\.is_active/i);
    expect(historyMigration).toMatch(/review_authority_application[\s\S]*?application\.applicant_id = auth\.uid\(\)/i);
    expect(historyMigration).toMatch(/pg_catalog\.length\(pg_catalog\.btrim\(p_review_notes\)\) < 10/i);
    expect(historyMigration).toMatch(/notify_user\(\s*application\.applicant_id/i);
    expect(historyMigration).toMatch(/public\.assert_admin\(\)[\s\S]*?if not public\.is_admin\(\)/i);
  });
});
