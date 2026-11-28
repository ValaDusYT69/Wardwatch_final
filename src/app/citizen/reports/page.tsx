import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";

export default function Reports() {
  return (
    <Suspense fallback={<ReportsSkeleton />}>
      <ReportsContent />
    </Suspense>
  );
}

async function ReportsContent() {
  await connection();
  const profile = await requireRole("CITIZEN");
  const db = await createClient();
  const { data, error } = await db
    .from("reports")
    .select("id,reference_number,title,status,created_at,category:categories(name),ward:wards(name)")
    .eq("citizen_id", profile.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Could not load citizen reports", {
      profileId: profile.id,
      message: error.message,
    });
    return (
      <main className="px-5 py-7 sm:px-8">
        <div className="surface rounded-2xl border border-red-200 p-6" role="alert">
          <h1 className="text-xl font-bold text-slate-950">Reports could not be loaded</h1>
          <p className="mt-2 text-sm text-slate-600">Your reports are safe. Refresh the page to try again.</p>
          <Link className="mt-4 inline-flex font-semibold text-indigo-700 underline" href="/citizen/reports">Try again</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="px-5 py-7 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-500">Citizen workspace</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">My reports</h1>
        </div>
        <Link className="primary-button" href="/citizen/reports/new"><Plus className="size-4" />Submit report</Link>
      </div>
      <section className="mt-7 grid gap-4">
        {data.map((report) => {
          const category = Array.isArray(report.category) ? report.category[0] : report.category;
          const ward = Array.isArray(report.ward) ? report.ward[0] : report.ward;
          return (
            <Link href={`/citizen/reports/${report.id}`} className="surface grid gap-4 rounded-2xl p-5 hover:-translate-y-0.5 hover:border-indigo-200 md:grid-cols-[1fr_auto]" key={report.id}>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{report.reference_number}</p>
                <h2 className="mt-2 text-lg font-bold text-slate-950">{report.title}</h2>
                <p className="mt-2 text-sm text-slate-500">{category?.name ?? "Category unavailable"} · {ward?.name ?? "Ward unavailable"}</p>
              </div>
              <div className="flex items-center justify-between gap-4 md:flex-col md:items-end">
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">{report.status}</span>
                <time dateTime={report.created_at} className="text-xs text-slate-500">{new Date(report.created_at).toLocaleDateString()}</time>
              </div>
            </Link>
          );
        })}
        {!data.length && (
          <div className="surface rounded-2xl px-6 py-16 text-center">
            <p className="font-bold text-slate-950">No reports yet</p>
            <p className="mt-2 text-sm text-slate-500">Submit the first issue in your area.</p>
            <Link className="secondary-button mt-5" href="/citizen/reports/new">Create report</Link>
          </div>
        )}
      </section>
    </main>
  );
}

function ReportsSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading reports" className="space-y-5 px-5 py-7 sm:px-8">
      <span className="sr-only">Loading reports</span>
      <div className="h-9 w-52 animate-pulse rounded bg-slate-200" />
      <div className="grid gap-4">
        {[1, 2, 3].map((item) => <div key={item} className="h-28 animate-pulse rounded-2xl bg-slate-100" />)}
      </div>
    </main>
  );
}
