import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { AdminPageLoading } from "@/components/admin/admin-page-loading";
import { AuthorityDirectory } from "@/components/admin/authority-directory";

const activeStatuses = ["ASSIGNED", "ACCEPTED", "IN_PROGRESS", "RESOLUTION_SUBMITTED", "REVISION_REQUESTED", "REOPENED"] as const;

export default function AdminAuthorities() {
  return (
    <Suspense fallback={<AdminPageLoading />}>
      <AdminAuthoritiesContent />
    </Suspense>
  );
}

async function AdminAuthoritiesContent() {
  await connection();
  await requireRole("ADMIN");
  const db = await createClient();
  const [authoritiesResult, departmentsResult] = await Promise.all([
    db.from("profiles").select("id,full_name,department_id").eq("role", "AUTHORITY").order("full_name"),
    db.from("departments").select("id,name").order("name"),
  ]);
  if (authoritiesResult.error) {
    console.error("Could not load Admin Authority directory", { message: authoritiesResult.error.message });
  }
  if (departmentsResult.error) {
    console.error("Could not load departments for the Admin Authority directory", { message: departmentsResult.error.message });
  }

  const authorities = authoritiesResult.data ?? [];
  const departments = departmentsResult.data ?? [];
  const departmentNames = new Map(departments.map((department) => [department.id, department.name]));
  const workloadResults = await Promise.all(authorities.map(async (authority) => {
    const [activeResult, completedResult] = await Promise.all([
      db.from("assignments")
        .select("id,reports!inner(status)", { count: "exact", head: true })
        .eq("authority_id", authority.id)
        .in("reports.status", [...activeStatuses]),
      db.from("assignments")
        .select("id,reports!inner(status)", { count: "exact", head: true })
        .eq("authority_id", authority.id)
        .eq("reports.status", "RESOLVED"),
    ]);
    const error = activeResult.error ?? completedResult.error;
    if (error) {
      console.error("Could not load Authority workload counts", {
        authorityId: authority.id,
        message: error.message,
      });
    }
    return {
      id: authority.id,
      active_tasks: activeResult.count ?? 0,
      completed_tasks: completedResult.count ?? 0,
      error,
    };
  }));
  const directoryError = authoritiesResult.error
    ?? departmentsResult.error
    ?? workloadResults.find((item) => item.error)?.error
    ?? null;
  const workloadByAuthority = new Map(workloadResults.map((item) => [item.id, item]));
  const directoryRows = authorities.map((authority) => ({
    ...authority,
    department_name: authority.department_id ? departmentNames.get(authority.department_id) ?? null : null,
    active_tasks: workloadByAuthority.get(authority.id)?.active_tasks ?? 0,
    completed_tasks: workloadByAuthority.get(authority.id)?.completed_tasks ?? 0,
  }));

  return (
    <main className="px-5 py-7 sm:px-8">
      <div><p className="text-sm font-semibold text-slate-500">Administration</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Authorities</h1><p className="mt-2 text-sm text-slate-500">Registered Authority profiles and current report workload.</p></div>
      {directoryError ? (
        <section role="alert" className="mt-7 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
          The Authority directory or workload counts could not be loaded. Refresh to try again.
        </section>
      ) : (
        <div className="mt-7"><AuthorityDirectory authorities={directoryRows} departments={departments} /></div>
      )}
    </main>
  );
}
