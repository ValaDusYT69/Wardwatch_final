import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261129010000_citizen_account_management_and_report_messages.sql"),
  "utf8",
);
const accountStatusRoute = readFileSync(
  resolve(process.cwd(), "src/app/api/admin/users/[id]/status/route.ts"),
  "utf8",
);
const reportMessagesRoute = readFileSync(
  resolve(process.cwd(), "src/app/api/reports/[reportId]/messages/route.ts"),
  "utf8",
);

describe("Admin account controls and report conversation contract (static; not live database tests)", () => {
  it("limits Admin suspension to Citizen profiles and requires an auditable reason", () => {
    expect(migration).toMatch(/create or replace function public\.admin_set_citizen_status\([\s\S]*?perform public\.assert_admin\(\)/i);
    expect(migration).toMatch(/target\.role <> 'CITIZEN'/i);
    expect(migration).toMatch(/p_reason[\s\S]*?between 10 and 1000/i);
    expect(migration).toMatch(/create table if not exists public\.account_status_history/i);
    expect(migration).toMatch(/create trigger profiles_account_status_history/i);
    expect(migration).toMatch(/CITIZEN_ACCOUNT_SUSPENDED/i);
    expect(migration).toMatch(/CITIZEN_ACCOUNT_REACTIVATED/i);
    expect(accountStatusRoute).toMatch(/isAdministrativeRole\(profile\.role\)/);
    expect(accountStatusRoute).toMatch(/rpc\("admin_set_citizen_status"/);
  });

  it("restricts conversations to report participants and makes message identity server-derived", () => {
    expect(migration).toMatch(/create table if not exists public\.report_messages/i);
    expect(migration).toMatch(/report_messages_read[\s\S]*?report_messages\.report_id/i);
    expect(migration).toMatch(/report_messages_insert[\s\S]*?sender_id = auth\.uid\(\)/i);
    expect(migration).toMatch(/a\.report_id = report_messages\.report_id/i);
    expect(migration).toMatch(/new\.sender_name :=/i);
    expect(migration).toMatch(/new\.sender_role :=/i);
    expect(migration).toMatch(/REPORT_MESSAGE_SENT/i);
    expect(migration).toMatch(/public\.notify_user\(/i);
    expect(reportMessagesRoute).toMatch(/getParticipantReport/);
    expect(reportMessagesRoute).toMatch(/sender_id: profile\.id/);
    expect(reportMessagesRoute).toMatch(/from\("report_messages"\)/);
  });
});
