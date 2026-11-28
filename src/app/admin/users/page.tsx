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
  await requireRole("ADMIN");
  return (
    <main className="px-5 py-7 sm:px-8">
      <div><p className="text-sm font-semibold text-slate-500">Administration</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Users</h1><p className="mt-2 text-sm text-slate-500">Registered profiles only. Role changes are intentionally disabled.</p></div>
      <AdminUsersTable />
    </main>
  );
}
