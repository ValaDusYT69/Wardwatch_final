import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/lib/auth/require-role";
import { AdminPageLoading } from "@/components/admin/admin-page-loading";
import { AdminUsersTable } from "@/components/admin/admin-users-table";

export default function AdminUsers() {
  return (
    <Suspense fallback={<AdminPageLoading />}>
      <AdminUsersContent />
    </Suspense>
  );
}

async function AdminUsersContent() {
  await connection();
  const profile = await requireRole("ADMIN");
  const canManageAppointments = profile.role === "SUPER_ADMIN";
  return (
    <main className="px-5 py-7 sm:px-8">
      <div>
        <p className="text-sm font-semibold text-slate-500">Administration</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Users</h1>
        <p className="mt-2 text-sm text-slate-500">
          {canManageAppointments
            ? "Appoint eligible Citizens as Admins or revoke Admin appointments. Changes are audited."
            : "Registered profiles are visible here. Only Super Admins can appoint or revoke Admins."}
        </p>
      </div>
      <AdminUsersTable canManageAppointments={canManageAppointments} />
    </main>
  );
}
