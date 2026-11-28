import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/lib/auth/require-role";
import { AuditLogTable } from "@/components/admin/audit-log-table";
import { AdminPageLoading } from "@/components/admin/admin-page-loading";

export default function AuditLogs() {
  return (
    <Suspense fallback={<AdminPageLoading />}>
      <AuditLogsContent />
    </Suspense>
  );
}

async function AuditLogsContent() {
  await connection();
  await requireRole("ADMIN");
  return (
    <main className="px-5 py-7 sm:px-8">
      <div><p className="text-sm font-semibold text-slate-500">Administration</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Audit logs</h1><p className="mt-2 text-sm text-slate-500">Searchable, paginated, read-only record of workflow events.</p></div>
      <AuditLogTable />
    </main>
  );
}
