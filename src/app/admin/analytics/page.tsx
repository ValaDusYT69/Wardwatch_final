import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { AdminPageLoading } from "@/components/admin/admin-page-loading";
import { ReportStatusChart } from "@/components/dashboard/report-status-chart";
import { AnimatedMetric } from "@/components/dashboard/animated-metric";
import { getAdminReportMetrics } from "@/lib/admin/report-metrics";

export default function AdminAnalytics() {
  return (
    <Suspense fallback={<AdminPageLoading />}>
      <AdminAnalyticsContent />
    </Suspense>
  );
}

async function AdminAnalyticsContent() {
  await connection();
  await requireRole("ADMIN");
  const db = await createClient();
  const metrics = await getAdminReportMetrics(db);
  if (!metrics.ok) {
    console.error("Could not load Admin analytics", { errors: metrics.errors });
  }

  return (
    <main className="px-5 py-7 sm:px-8">
      <div><p className="text-sm font-semibold text-slate-500">Administration</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Analytics</h1><p className="mt-2 text-sm text-slate-500">Operational totals use exact database counts.</p></div>
      {!metrics.ok ? (
        <section role="alert" className="mt-7 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
          Analytics could not be loaded. Refresh the page to try again.
        </section>
      ) : metrics.data.total === 0 ? (
        <section className="surface mt-7 rounded-2xl px-6 py-16 text-center">
          <h2 className="font-bold text-slate-950">No report data yet</h2>
          <p className="mt-2 text-sm text-slate-500">Operational charts will appear when reports are submitted.</p>
        </section>
      ) : (
        <>
          <section className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <article className="surface metric-card rounded-2xl p-5"><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Total reports</p><p className="mt-3 text-3xl font-bold text-slate-950"><AnimatedMetric value={metrics.data.total} /></p></article>
            {metrics.data.summary.map((item) => <article key={item.label} className="surface metric-card rounded-2xl p-5"><p className="text-xs font-bold uppercase tracking-wider text-slate-400">{item.label}</p><p className="mt-3 text-3xl font-bold text-slate-950"><AnimatedMetric value={item.value} /></p></article>)}
          </section>
          <section className="mt-7 grid gap-5 xl:grid-cols-2">
            <div className="surface rounded-2xl p-5 sm:p-6"><h2 className="font-bold text-slate-950">Reports by status</h2><div className="mt-5"><ReportStatusChart data={metrics.data.statusCounts}/></div></div>
            <div className="surface rounded-2xl p-5 sm:p-6"><h2 className="font-bold text-slate-950">Reports by priority</h2><div className="mt-5"><ReportStatusChart data={metrics.data.priorityCounts}/></div></div>
            <div className="surface rounded-2xl p-5 sm:p-6 xl:col-span-2"><h2 className="font-bold text-slate-950">Reports by category</h2><div className="mt-5"><ReportStatusChart data={metrics.data.categoryCounts}/></div></div>
          </section>
        </>
      )}
    </main>
  );
}
