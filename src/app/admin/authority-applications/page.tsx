import { Suspense } from "react";
import { connection } from "next/server";
import { AdminPageLoading } from "@/components/admin/admin-page-loading";
import { AuthorityApplicationsWorkspace } from "@/components/admin/authority-applications-workspace";
import { requireRole } from "@/lib/auth/require-role";

export default function AdminAuthorityApplicationsPage() {
  return <Suspense fallback={<AdminPageLoading />}><AdminAuthorityApplicationsContent /></Suspense>;
}

async function AdminAuthorityApplicationsContent() {
  await connection();
  await requireRole("ADMIN");
  return (
    <main className="px-5 py-7 sm:px-8">
      <p className="text-sm font-semibold text-slate-500">Administration</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Authority applications</h1>
      <p className="mt-2 text-sm text-slate-500">Review Citizen applications, record a decision, and choose the final department before Authority appointment.</p>
      <AuthorityApplicationsWorkspace />
    </main>
  );
}
