import { Suspense } from "react";
import { connection } from "next/server";
import { AdminPageLoading } from "@/components/admin/admin-page-loading";
import { SystemActivity } from "@/components/super-admin/system-activity";
import { requireRole } from "@/lib/auth/require-role";

export default function SuperAdminActivityPage() {
  return <Suspense fallback={<AdminPageLoading />}><SuperAdminActivityContent /></Suspense>;
}

async function SuperAdminActivityContent() {
  await connection();
  await requireRole("SUPER_ADMIN");
  return (
    <main className="px-5 py-7 sm:px-8">
      <p className="text-sm font-semibold text-slate-500">Super Admin workspace</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">System activity</h1>
      <p className="mt-2 text-sm text-slate-500">Read-only record of administrative operations and role appointments.</p>
      <SystemActivity />
    </main>
  );
}
