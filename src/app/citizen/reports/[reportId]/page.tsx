import { connection } from "next/server";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { ReportImageGallery } from "@/components/reports/report-image-gallery";
import { ReopenButton } from "@/components/reports/reopen-button";
import { ReportLocationMap } from "@/components/maps/report-location-map";
import { ReportConversation } from "@/components/reports/report-conversation";
import { StatusBadge } from "@/components/reports/status-badge";
import { CheckCircle2 } from "lucide-react";

type ReportDetailParams = Promise<{ reportId: string }>;
type ReportDetailSearchParams = Promise<{ submitted?: string | string[] }>;

export default function ReportDetail({
  params,
  searchParams,
}: {
  params: ReportDetailParams;
  searchParams: ReportDetailSearchParams;
}) {
  return (
    <Suspense fallback={<ReportDetailSkeleton />}>
      <ReportDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ReportDetailContent({
  params,
  searchParams,
}: {
  params: ReportDetailParams;
  searchParams: ReportDetailSearchParams;
}) {
  await connection();
  const { reportId } = await params;
  const { submitted } = await searchParams;
  const validId = z.string().uuid().safeParse(reportId);
  if (!validId.success) notFound();

  const profile = await requireRole("CITIZEN");
  const db = await createClient();
  const { data, error } = await db
    .from("reports")
    .select("*,category:categories(name),ward:wards(name),report_media(*),status_history(*)")
    .eq("id", validId.data)
    .eq("citizen_id", profile.id)
    .maybeSingle();

  if (error) {
    console.error("Could not load citizen report details", {
      reportId: validId.data,
      profileId: profile.id,
      message: error.message,
    });
    return (
      <main className="px-5 py-7 sm:px-8">
        <section className="surface rounded-2xl border border-red-200 p-6" role="alert">
          <h1 className="text-xl font-bold text-slate-950">Report details could not be loaded</h1>
          <p className="mt-2 text-sm text-slate-600">Your report is safe. Refresh the page to try again.</p>
          <a className="mt-4 inline-flex font-semibold text-indigo-700 underline" href={`/citizen/reports/${validId.data}`}>Try again</a>
        </section>
      </main>
    );
  }

  if (!data) notFound();

  const category = Array.isArray(data.category) ? data.category[0] : data.category;
  const ward = Array.isArray(data.ward) ? data.ward[0] : data.ward;
  const media = Array.isArray(data.report_media) ? data.report_media : [];
  const statusHistory = Array.isArray(data.status_history)
    ? [...data.status_history].sort((a, b) => a.created_at.localeCompare(b.created_at))
    : [];

  return (
    <main className="px-5 py-7 sm:px-8">
      {submitted === "1" && (
        <section className="report-success mb-6 flex items-start gap-4 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-white p-5 shadow-sm" role="status">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-bold text-emerald-950">Your concern has been received.</h2>
            <p className="mt-1 text-sm leading-6 text-emerald-900/80">Your report is now in WardWatch&apos;s review workflow. You can follow each update here.</p>
          </div>
        </section>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-500">{data.reference_number}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">{data.title}</h1>
          <p className="mt-2 text-sm text-slate-500">
            Submitted <time dateTime={data.created_at}>{new Date(data.created_at).toLocaleString()}</time>
          </p>
        </div>
        <StatusBadge status={data.status} />
      </div>
      <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid gap-5">
          <section className="surface rounded-2xl p-5 sm:p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Report details</p>
            <p className="mt-4 whitespace-pre-wrap leading-7 text-slate-700">{data.description}</p>
            <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
              <div><dt className="text-xs font-bold text-slate-400">Category</dt><dd className="mt-1 font-semibold text-slate-800">{category?.name ?? "Not available"}</dd></div>
              <div><dt className="text-xs font-bold text-slate-400">Ward</dt><dd className="mt-1 font-semibold text-slate-800">{ward?.name ?? "Not available"}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs font-bold text-slate-400">Address</dt><dd className="mt-1 font-semibold text-slate-800">{data.address}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs font-bold text-slate-400">Coordinates</dt><dd className="mt-1 font-semibold text-slate-800">{data.latitude}, {data.longitude}</dd></div>
            </dl>
            <div className="mt-5">
              <ReportLocationMap latitude={Number(data.latitude)} longitude={Number(data.longitude)} />
            </div>
          </section>
          {data.review_remarks && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5"><h2 className="font-bold text-amber-950">Administrative feedback</h2><p className="mt-2 text-sm leading-6 text-amber-900">{data.review_remarks}</p></div>}
          <section className="surface rounded-2xl p-5 sm:p-6">
            <h2 className="font-bold text-slate-950">Initial photographs</h2>
            <div className="mt-4"><ReportImageGallery media={media} kinds={["INITIAL"]} /></div>
          </section>
          <section className="surface rounded-2xl p-5 sm:p-6">
            <h2 className="font-bold text-slate-950">Resolution evidence</h2>
            <div className="mt-4"><ReportImageGallery media={media} kinds={["BEFORE", "AFTER"]} /></div>
          </section>
          <ReportConversation reportId={data.id} currentUserId={profile.id} />
        </div>
        <aside className="grid h-fit gap-5">
          {data.status === "RESOLVED" && <ReopenButton reportId={data.id} />}
          <section className="surface rounded-2xl p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Status timeline</p>
            {statusHistory.length ? (
              <ol className="mt-5 grid gap-4">
                {statusHistory.map((history) => (
                  <li className="relative border-l-2 border-indigo-100 pl-4" key={history.id}>
                    <span className="absolute -left-[5px] top-1 size-2 rounded-full bg-indigo-600" />
                    <p className="font-bold text-slate-850">{history.to_status}</p>
                    <p className="mt-1 text-xs text-slate-500">{new Date(history.created_at).toLocaleString()}</p>
                    {history.remarks && <p className="mt-2 text-sm text-slate-600">{history.remarks}</p>}
                  </li>
                ))}
              </ol>
            ) : <p className="mt-4 text-sm text-slate-500">No status updates are available yet.</p>}
          </section>
        </aside>
      </div>
    </main>
  );
}

function ReportDetailSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading report details" className="space-y-5 px-5 py-7 sm:px-8">
      <span className="sr-only">Loading report details</span>
      <div className="h-10 w-80 max-w-full animate-pulse rounded bg-slate-200" />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="h-[34rem] animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />
      </div>
    </main>
  );
}
