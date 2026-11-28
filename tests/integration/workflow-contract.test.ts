import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261128130000_workflow_operations.sql"), "utf8");

describe("workflow database contract", () => {
  it("exposes every required workflow RPC as a security-definer transaction", () => {
    for (const name of ["admin_verify_report", "admin_reject_report", "admin_assign_report", "authority_accept_assignment", "authority_start_work", "authority_submit_resolution", "admin_approve_resolution", "admin_request_revision", "citizen_request_reopening", "admin_approve_reopening"]) {
      expect(migration).toContain(`function public.${name}`);
    }
    expect(migration.match(/security definer set search_path=public/g)?.length).toBeGreaterThanOrEqual(10);
  });

  it("locks stateful records and denies public execution of internal helpers", () => {
    expect(migration).toContain("for update");
    expect(migration).toContain("revoke all on function public.transition_report");
    expect(migration).toContain("grant execute on function public.admin_verify_report");
  });

  it("revalidates Admin assignment eligibility and verified report state in the database RPC", () => {
    expect(migration).toContain("role='AUTHORITY' and department_id=p_department_id");
    expect(migration).toContain("array['VERIFIED']::public.report_status[],'ASSIGNED'");
    expect(migration).toContain("insert into public.assignments(report_id,authority_id,department_id,assigned_by)");
  });
});
