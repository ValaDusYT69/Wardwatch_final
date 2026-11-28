import Link from "next/link";
import { ArrowRight, HeartHandshake, MapPin, Plus } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { StatCard } from "@/components/dashboard/stat-card";
import { StatusBadge } from "@/components/reports/status-badge";

export default function CitizenDashboard() {
  return (
    <Suspense fallback={<CitizenDashboardSkeleton />}>
      <CitizenDashboardContent />
    </Suspense>
  );
}

async function CitizenDashboardContent() {
  await connection();
  const p = await requireRole("CITIZEN");
  const db = await createClient();
  const { data: rows } = await db
    .from("reports")
    .select("id,reference_number,title,status,created_at")
    .eq("citizen_id", p.id)
    .order("created_at", { ascending: false })
    .limit(5);
  const { data: statusRows } = await db.from("reports").select("status").eq("citizen_id", p.id);
  const data = statusRows ?? [];
  const reports = rows ?? [];
  const count = (statuses: string[]) => data.filter((item) => statuses.includes(item.status)).length;

  return (
    <main className="px-5 py-7 sm:px-8">
      <section className="portal-welcome grid gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="max-w-2xl">
          <p className="welcome-kicker text-xs font-extrabold uppercase tracking-[0.18em]">Your neighborhood, in motion</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            Welcome{p.full_name ? `, ${p.full_name.split(" ")[0]}` : " to WardWatch"}
          </h1>
          <p className="mt-3 text-xl font-semibold leading-snug text-white sm:text-2xl">Your voice can make your neighbourhood better.</p>
          <p className="welcome-copy mt-3 max-w-xl text-sm leading-6 sm:text-base">Share what needs attention nearby. Follow each update as your report moves toward real-world action.</p>
          <Link className="primary-button mt-6 bg-white text-slate-900 hover:bg-slate-100" href="/citizen/reports/new">
            <Plus className="size-4" aria-hidden="true" /> Report an issue
          </Link>
        </div>
        <div className="relative mx-auto grid size-44 place-items-center sm:size-52 lg:mr-5" aria-hidden="true">
          <span className="absolute inset-2 rounded-full border border-white/15" />
          <span className="absolute inset-7 rounded-full border border-white/15" />
          <span className="absolute inset-12 rounded-full border border-white/15" />
          <span className="welcome-icon grid size-16 place-items-center rounded-[1.35rem]">
            <MapPin className="size-7" />
          </span>
          <span className="absolute right-8 top-8 grid size-9 place-items-center rounded-full bg-white/10 text-emerald-200"><HeartHandshake className="size-4" /></span>
          <span className="absolute bottom-8 left-7 size-2.5 rounded-full bg-teal-200 shadow-[0_0_16px_rgba(153,246,228,.8)]" />
        </div>
      </section>

      <section className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total reports" value={data.length} detail="All submitted reports" />
        <StatCard label="Pending" value={count(["SUBMITTED", "UNDER_REVIEW", "VERIFIED", "ASSIGNED", "ACCEPTED"])} detail="Awaiting progress" />
        <StatCard label="In progress" value={count(["IN_PROGRESS", "RESOLUTION_SUBMITTED", "REVISION_REQUESTED"])} detail="Active resolutions" />
        <StatCard label="Resolved" value={count(["RESOLVED"])} detail="Closed reports" />
      </section>

      <section className="mt-7 grid gap-5 xl:grid-cols-[1fr_320px]">
        <div className="surface overflow-hidden rounded-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Activity</p><h2 className="mt-1 font-bold text-slate-950">Recent reports</h2></div>
            <Link className="flex items-center gap-1 text-sm font-bold text-indigo-700" href="/citizen/reports">View all <ArrowRight className="size-4" /></Link>
          </div>
          {reports.length ? (
            <div className="divide-y divide-slate-100">
              {reports.map((report) => (
                <Link href={`/citizen/reports/${report.id}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50" key={report.id}>
                  <div className="min-w-0"><p className="truncate font-bold text-slate-900">{report.title}</p><p className="mt-1 text-xs text-slate-500">{report.reference_number}</p></div>
                  <StatusBadge status={report.status} />
                </Link>
              ))}
            </div>
          ) : (
            <div className="px-5 py-12 text-center">
              <p className="font-bold text-slate-900">No reports yet</p>
              <p className="mt-2 text-sm text-slate-500">Start with a location, description and photo.</p>
              <Link className="secondary-button mt-5" href="/citizen/reports/new">Create your first report</Link>
            </div>
          )}
        </div>
        <aside className="surface rounded-2xl p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">A clear path forward</p>
          <h2 className="mt-2 font-bold text-slate-950">From your voice to visible progress</h2>
          <ol className="journey-track mt-5 text-sm text-slate-600">
            <li className="journey-step"><span className="journey-icon"><MapPin className="size-4" /></span><span className="pt-1"><b className="block text-slate-900">You report it</b><span className="mt-1 block">Share the issue and its location.</span></span></li>
            <li className="journey-step"><span className="journey-icon"><HeartHandshake className="size-4" /></span><span className="pt-1"><b className="block text-slate-900">Teams take action</b><span className="mt-1 block">Review and field work are tracked.</span></span></li>
            <li className="journey-step"><span className="journey-icon"><ArrowRight className="size-4" /></span><span className="pt-1"><b className="block text-slate-900">You see the outcome</b><span className="mt-1 block">Follow updates on your report.</span></span></li>
          </ol>
        </aside>
      </section>
    </main>
  );
}

function CitizenDashboardSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading citizen dashboard" className="px-5 py-7 sm:px-8">
      <span className="sr-only">Loading citizen dashboard</span>
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="space-y-2">
          <div className="h-4 w-36 animate-pulse rounded bg-slate-200" />
          <div className="h-9 w-64 animate-pulse rounded bg-slate-200" />
        </div>
        <div className="h-11 w-40 animate-pulse rounded-xl bg-indigo-100" />
      </div>

      <section className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => (
          <div className="surface rounded-2xl p-5" key={index}>
            <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
            <div className="mt-3 h-9 w-16 animate-pulse rounded bg-slate-200" />
            <div className="mt-3 h-3 w-36 animate-pulse rounded bg-slate-100" />
          </div>
        ))}
      </section>

      <section className="mt-7 grid gap-5 xl:grid-cols-[1fr_320px]">
        <div className="surface overflow-hidden rounded-2xl">
          <div className="border-b border-slate-100 px-5 py-4">
            <div className="h-3 w-20 animate-pulse rounded bg-slate-200" />
            <div className="mt-2 h-5 w-32 animate-pulse rounded bg-slate-200" />
          </div>
          <div className="divide-y divide-slate-100" aria-hidden="true">
            {Array.from({ length: 3 }, (_, index) => (
              <div className="flex items-center justify-between gap-4 px-5 py-4" key={index}>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
                  <div className="h-3 w-28 animate-pulse rounded bg-slate-100" />
                </div>
                <div className="h-6 w-24 animate-pulse rounded-full bg-slate-100" />
              </div>
            ))}
          </div>
        </div>
        <aside className="surface rounded-2xl p-5" aria-hidden="true">
          <div className="h-3 w-20 animate-pulse rounded bg-slate-200" />
          <div className="mt-3 h-5 w-40 animate-pulse rounded bg-slate-200" />
          <div className="mt-6 grid gap-4">
            {Array.from({ length: 3 }, (_, index) => (
              <div className="h-4 w-full animate-pulse rounded bg-slate-100" key={index} />
            ))}
          </div>
        </aside>
      </section>
    </main>
  );
}
