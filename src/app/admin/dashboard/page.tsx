import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ArrowRight, ClipboardCheck, ShieldCheck } from "lucide-react";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { AdminPageLoading } from "@/components/admin/admin-page-loading";
import { StatCard } from "@/components/dashboard/stat-card";
import { ReportStatusChart } from "@/components/dashboard/report-status-chart";
import { getAdminReportMetrics } from "@/lib/admin/report-metrics";
import { StatusBadge } from "@/components/reports/status-badge";

export default function AdminDashboard() {
  return (
    <Suspense fallback={<AdminPageLoading />}>
      <AdminDashboardContent />
    </Suspense>
  );
}

async function AdminDashboardContent() {
  await connection();
  await requireRole("ADMIN");
  const db = await createClient();
  const [metrics, recentResult, activityResult] = await Promise.all([
    getAdminReportMetrics(db),
    db.from("reports")
      .select("id,reference_number,title,status,priority,created_at")
      .order("created_at", { ascending: false })
      .limit(6),
    db.from("audit_logs")
      .select("id,action,entity_type,created_at")
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  if (!metrics.ok) {
    console.error("Could not load Admin dashboard metrics", { errors: metrics.errors });
  }
  if (recentResult.error) {
    console.error("Could not load recent Admin reports", { message: recentResult.error.message });
  }
  if (activityResult.error) {
    console.error("Could not load Admin activity", { message: activityResult.error.message });
  }

  return (
    <main className="px-5 py-7 sm:px-8">
      <section className="portal-welcome grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div>
          <p className="welcome-kicker text-xs font-extrabold uppercase tracking-[0.18em]">Civic coordination</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Move the work that matters forward.</h1>
          <p className="welcome-copy mt-3 max-w-2xl text-sm leading-6 sm:text-base">Review community reports, connect them with the right teams, and keep every decision visible and accountable.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link className="primary-button bg-white text-slate-900 hover:bg-slate-100" href="/admin/reports">
              <ClipboardCheck className="size-4" aria-hidden="true" /> Review reports
            </Link>
            <Link className="secondary-button border-white/20 bg-white/10 text-white hover:bg-white/15" href="/admin/authority-applications">
              Authority applications <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className="welcome-icon mx-auto grid size-24 place-items-center rounded-[1.7rem] lg:mr-6 lg:size-28" aria-hidden="true">
          <ShieldCheck className="size-10" />
        </div>
      </section>
      {metrics.ok ? (
        <>
          <section className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard label="Total reports" value={metrics.data.total} detail="Exact count of all reports" />
            {metrics.data.summary.map((item) => (
              <StatCard key={item.label} label={item.label} value={item.value} detail={item.detail} />
            ))}
          </section>
          <section className="mt-7 grid gap-5 xl:grid-cols-2">
            <div className="surface rounded-2xl p-5 sm:p-6">
              <h2 className="font-bold text-slate-950">Priority distribution</h2>
              <div className="mt-4"><ReportStatusChart data={metrics.data.priorityCounts} /></div>
            </div>
            <div className="surface rounded-2xl p-5 sm:p-6">
              <h2 className="font-bold text-slate-950">Category distribution</h2>
              <div className="mt-4">
                {metrics.data.categoryCounts.length ? (
                  <ReportStatusChart data={metrics.data.categoryCounts} />
                ) : (
                  <p className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">No categories are configured.</p>
                )}
              </div>
            </div>
          </section>
        </>
      ) : (
        <section role="alert" className="mt-7 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
          Dashboard statistics could not be loaded. Refresh the page to try again.
        </section>
      )}
      <section className="surface mt-7 overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Queue</p><h2 className="mt-1 font-bold text-slate-950">Recent reports</h2></div>
          <Link className="flex items-center gap-1 text-sm font-bold text-indigo-700" href="/admin/reports">View reports <ArrowRight className="size-4" /></Link>
        </div>
        {recentResult.error ? (
          <p role="alert" className="px-5 py-10 text-center text-sm text-red-700">Recent reports could not be loaded.</p>
        ) : recentResult.data?.length ? (
          <div className="divide-y divide-slate-100">
            {recentResult.data.map((report) => (
              <Link href={`/admin/reports/${report.id}`} className="grid gap-3 px-5 py-4 hover:bg-slate-50 sm:grid-cols-[1fr_auto_auto]" key={report.id}>
                <div className="min-w-0"><p className="truncate font-bold text-slate-900">{report.title}</p><p className="mt-1 text-xs text-slate-500">{report.reference_number}</p></div>
                <StatusBadge status={report.status} />
                <span className={`priority-badge priority-${report.priority.toLowerCase()}`}>{report.priority}</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="px-5 py-12 text-center text-sm text-slate-500">No reports have been submitted yet.</div>
        )}
      </section>
      <section className="surface mt-7 overflow-hidden rounded-2xl">
        <div className="border-b border-slate-100 px-5 py-4">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Audit trail</p>
          <h2 className="mt-1 font-bold text-slate-950">Recent activity</h2>
        </div>
        {activityResult.error ? (
          <p role="alert" className="px-5 py-8 text-sm text-red-700">Activity could not be loaded.</p>
        ) : activityResult.data?.length ? (
          <ul className="divide-y divide-slate-100">
            {activityResult.data.map((activity) => (
              <li key={activity.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
                <p className="text-sm font-semibold text-slate-800">{activity.action} <span className="font-normal text-slate-500">· {activity.entity_type}</span></p>
                <time className="text-xs text-slate-500" dateTime={activity.created_at}>{new Date(activity.created_at).toLocaleString()}</time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-8 text-sm text-slate-500">No recent activity is recorded.</p>
        )}
      </section>
    </main>
  );
}
