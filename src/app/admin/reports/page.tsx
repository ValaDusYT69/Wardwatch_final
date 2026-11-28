import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { AdminPageLoading } from "@/components/admin/admin-page-loading";
import { AdminReportTable } from "@/components/reports/admin-report-table";

export default function AdminReports() {
  return (
    <Suspense fallback={<AdminPageLoading />}>
      <AdminReportsContent />
    </Suspense>
  );
}

async function AdminReportsContent() {
  await connection();
  await requireRole("ADMIN");
  const db = await createClient();
  const [categoriesResult, wardsResult] = await Promise.all([
    db.from("categories").select("id,name").order("name"),
    db.from("wards").select("id,name").order("name"),
  ]);
  if (categoriesResult.error) {
    console.error("Could not load Admin report category filters", { message: categoriesResult.error.message });
  }
  if (wardsResult.error) {
    console.error("Could not load Admin report ward filters", { message: wardsResult.error.message });
  }

  return (
    <main className="px-5 py-7 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-semibold text-slate-500">Operations</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Reports</h1></div>
      </div>
      {(categoriesResult.error || wardsResult.error) ? (
        <section role="alert" className="mt-7 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
          Report filters could not be loaded. Refresh the page to try again.
        </section>
      ) : (
        <div className="mt-7">
          <AdminReportTable categories={categoriesResult.data ?? []} wards={wardsResult.data ?? []} />
        </div>
      )}
    </main>
  );
}
