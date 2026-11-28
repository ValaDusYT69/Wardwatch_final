import { Suspense } from "react";
import { connection } from "next/server";
import { AdminPageLoading } from "@/components/admin/admin-page-loading";
import { AdminAppointmentsWorkspace } from "@/components/super-admin/admin-appointments-workspace";
import { requireRole } from "@/lib/auth/require-role";

export default function SuperAdminAdminsPage() {
  return <Suspense fallback={<AdminPageLoading />}><SuperAdminAdminsContent /></Suspense>;
}

async function SuperAdminAdminsContent() {
  await connection();
  await requireRole("SUPER_ADMIN");
  return (
    <main className="px-5 py-7 sm:px-8">
      <p className="text-sm font-semibold text-slate-500">Super Admin workspace</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Admin appointments</h1>
      <p className="mt-2 text-sm text-slate-500">Appoint existing active Citizens or revoke an Admin appointment. All changes are validated in PostgreSQL and audited.</p>
      <AdminAppointmentsWorkspace />
    </main>
  );
}
