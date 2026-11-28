import { connection } from "next/server";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth/require-role";
import { ReportForm } from "@/components/forms/report-form";

export default function NewReport() {
  return (
    <Suspense fallback={<NewReportSkeleton />}>
      <NewReportContent />
    </Suspense>
  );
}

async function NewReportContent() {
  await connection();
  await requireRole("CITIZEN");
  return (
    <main className="px-5 py-7 sm:px-8">
      <div className="max-w-5xl">
        <p className="text-sm font-semibold text-slate-500">Citizen workspace</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Report an issue</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Provide the location, category and evidence needed for administrative review.</p>
      </div>
      <div className="surface mt-7 max-w-5xl rounded-2xl p-5 sm:p-7"><ReportForm /></div>
    </main>
  );
}

function NewReportSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading report form" className="px-5 py-7 sm:px-8">
      <span className="sr-only">Loading report form</span>
      <div className="max-w-5xl space-y-3">
        <div className="h-4 w-36 animate-pulse rounded bg-slate-200" />
        <div className="h-9 w-64 animate-pulse rounded bg-slate-200" />
        <div className="h-4 max-w-2xl animate-pulse rounded bg-slate-100" />
      </div>
      <div className="surface mt-7 max-w-5xl rounded-2xl p-5 sm:p-7">
        <div className="grid gap-6" aria-hidden="true">
          <div className="grid gap-4 rounded-2xl border border-slate-200 p-5">
            <div className="h-3 w-24 animate-pulse rounded bg-slate-200" />
            <div className="h-12 w-full animate-pulse rounded-xl bg-slate-100" />
            <div className="h-32 w-full animate-pulse rounded-xl bg-slate-100" />
            <div className="grid gap-4 md:grid-cols-2">
              <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
              <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
            </div>
          </div>
          <div className="grid gap-4 rounded-2xl border border-slate-200 p-5">
            <div className="h-3 w-36 animate-pulse rounded bg-slate-200" />
            <div className="h-72 animate-pulse rounded-xl bg-slate-100" />
          </div>
        </div>
      </div>
    </main>
  );
}
