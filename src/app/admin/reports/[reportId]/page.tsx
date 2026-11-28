import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { AdminPageLoading } from "@/components/admin/admin-page-loading";
import { AdminReportActions } from "@/components/reports/admin-report-actions";
import { ReportImageGallery } from "@/components/reports/report-image-gallery";
import { ReportLocationMap } from "@/components/maps/report-location-map";
import { ReportConversation } from "@/components/reports/report-conversation";
import { StatusBadge } from "@/components/reports/status-badge";

type AdminReportDetailParams = Promise<{ reportId: string }>;

export default function AdminReportDetail({ params }: { params: AdminReportDetailParams }) {
  return (
    <Suspense fallback={<AdminPageLoading />}>
      <AdminReportDetailContent params={params} />
    </Suspense>
  );
}

async function AdminReportDetailContent({ params }: { params: AdminReportDetailParams }) {
  await connection();
  const profile = await requireRole("ADMIN");
  const { reportId } = await params;
  const db = await createClient();
  const reportResult = await db
    .from("reports")
    .select("id,reference_number,title,description,status,priority,address,latitude,longitude,citizen_id,created_at,category:categories(name),ward:wards(name),citizen:profiles!reports_citizen_id_fkey(full_name)")
    .eq("id", reportId)
    .maybeSingle();

  if (reportResult.error) {
    console.error("Could not load Admin report details", { reportId, message: reportResult.error.message });
    return <ReportLoadError />;
  }
  if (!reportResult.data) notFound();

  const [mediaResult, historyResult, resolutionsResult] = await Promise.all([
    db.from("report_media").select("id,storage_path,kind,uploaded_by,created_at").eq("report_id", reportId).order("created_at"),
    db.from("status_history").select("id,from_status,to_status,changed_by,remarks,created_at").eq("report_id", reportId).order("created_at").order("id"),
    db.from("resolution_submissions").select("id,description,review_remarks,created_at,approved_at,submitted_by,reviewed_by").eq("report_id", reportId).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1),
  ]);
  const relatedError = mediaResult.error ?? historyResult.error ?? resolutionsResult.error;
  if (relatedError) {
    console.error("Could not load related Admin report information", { reportId, message: relatedError.message });
    return <ReportLoadError />;
  }

  const report = reportResult.data;
  const [authorityOptionsResult, departmentOptionsResult] = report.status === "VERIFIED"
    ? await Promise.all([
      db.from("profiles").select("id,full_name,department_id").eq("role", "AUTHORITY").eq("is_active", true).order("full_name"),
      db.from("departments").select("id,name").order("name"),
    ])
    : [null, null];
  const assignmentOptionsError = authorityOptionsResult?.error ?? departmentOptionsResult?.error;
  if (assignmentOptionsError) {
    console.error("Could not load Admin assignment options", { reportId, message: assignmentOptionsError.message });
  }
  const authorities = authorityOptionsResult?.data ?? [];
  const departments = departmentOptionsResult?.data ?? [];
  const category = Array.isArray(report.category) ? report.category[0] : report.category;
  const ward = Array.isArray(report.ward) ? report.ward[0] : report.ward;
  const citizen = Array.isArray(report.citizen) ? report.citizen[0] : report.citizen;
  const latestResolution = resolutionsResult.data?.[0];

  return (
    <main className="px-5 py-7 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-500">{report.reference_number}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">{report.title}</h1>
          <p className="mt-2 text-sm text-slate-500">Submitted {new Date(report.created_at).toLocaleString()}</p>
        </div>
        <StatusBadge status={report.status} />
      </div>
      <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid gap-5">
          <section className="surface rounded-2xl p-5 sm:p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Report information</p>
            <p className="mt-4 max-w-3xl leading-7 text-slate-700">{report.description}</p>
            <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
              <div><dt className="text-xs font-bold text-slate-400">Category</dt><dd className="mt-1 font-semibold text-slate-800">{category?.name ?? "Unavailable"}</dd></div>
              <div><dt className="text-xs font-bold text-slate-400">Ward</dt><dd className="mt-1 font-semibold text-slate-800">{ward?.name ?? "Unavailable"}</dd></div>
              <div><dt className="text-xs font-bold text-slate-400">Priority</dt><dd className="mt-1 font-semibold text-slate-800">{report.priority}</dd></div>
              <div><dt className="text-xs font-bold text-slate-400">Reported by</dt><dd className="mt-1 font-semibold text-slate-800">{citizen?.full_name || "Citizen profile unavailable"}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs font-bold text-slate-400">Address</dt><dd className="mt-1 font-semibold text-slate-800">{report.address}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs font-bold text-slate-400">Selected map point</dt><dd className="mt-1 font-mono text-sm text-slate-700">{report.latitude}, {report.longitude}</dd></div>
            </dl>
            <div className="mt-5">
              <ReportLocationMap latitude={Number(report.latitude)} longitude={Number(report.longitude)} />
            </div>
          </section>

          <section className="surface rounded-2xl p-5 sm:p-6">
            <h2 className="font-bold text-slate-950">Report evidence</h2>
            <div className="mt-4"><ReportImageGallery media={mediaResult.data ?? []} /></div>
          </section>

          {latestResolution && (
            <section className="surface rounded-2xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Latest resolution submission</p>
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${latestResolution.approved_at ? "bg-emerald-50 text-emerald-700" : latestResolution.review_remarks ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-700"}`}>
                  {latestResolution.approved_at ? "Approved" : latestResolution.review_remarks ? "Revision requested" : "Awaiting review"}
                </span>
              </div>
              <p className="mt-3 text-xs text-slate-500">Submitted {new Date(latestResolution.created_at).toLocaleString()}</p>
              <p className="mt-3 leading-7 text-slate-700">{latestResolution.description}</p>
              {latestResolution.review_remarks && <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900"><span className="font-bold">Review remarks:</span> {latestResolution.review_remarks}</p>}
            </section>
          )}

          <section className="surface rounded-2xl p-5 sm:p-6">
            <h2 className="font-bold text-slate-950">Status history</h2>
            {historyResult.data?.length ? (
              <ol className="mt-5 space-y-0">
                {historyResult.data.map((event, index) => (
                  <li key={event.id} className="relative flex gap-4 pb-6 last:pb-0">
                    {index < (historyResult.data?.length ?? 0) - 1 && <span aria-hidden="true" className="absolute left-[7px] top-4 h-full w-px bg-slate-200" />}
                    <span aria-hidden="true" className="relative mt-1 size-4 shrink-0 rounded-full border-4 border-indigo-100 bg-indigo-600" />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">
                        {event.from_status ? `${event.from_status.replaceAll("_", " ")} → ` : ""}
                        {event.to_status.replaceAll("_", " ")}
                      </p>
                      <time className="mt-1 block text-xs text-slate-500" dateTime={event.created_at}>{new Date(event.created_at).toLocaleString()}</time>
                      {event.remarks && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{event.remarks}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-sm text-slate-500">No status changes have been recorded.</p>
            )}
          </section>
          <ReportConversation reportId={report.id} currentUserId={profile.id} />
        </div>

        <aside className="surface h-fit rounded-2xl p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Review workspace</p>
          <dl className="mt-4 grid gap-3 border-b border-slate-100 pb-5 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-slate-500">Status</dt><dd className="text-right font-bold text-slate-800">{report.status.replaceAll("_", " ")}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-500">Priority</dt><dd className="font-bold text-slate-800">{report.priority}</dd></div>
          </dl>
          <AdminReportActions
            reportId={report.id}
            status={report.status}
            resolutionId={latestResolution?.id}
            authorities={authorities}
            departments={departments}
            assignmentOptionsError={assignmentOptionsError ? "Assignment options could not be loaded. Refresh the page to try again." : undefined}
          />
        </aside>
      </div>
    </main>
  );
}

function ReportLoadError() {
  return (
    <main className="px-5 py-7 sm:px-8">
      <section role="alert" className="mx-auto max-w-2xl rounded-2xl border border-red-200 bg-red-50 p-6">
        <h1 className="text-lg font-bold text-red-900">Report details are unavailable</h1>
        <p className="mt-2 text-sm leading-6 text-red-800">The report could not be loaded from the database. Refresh the page or return to the reports list and try again.</p>
        <Link href="/admin/reports" className="mt-4 inline-flex rounded-lg bg-red-900 px-4 py-2 text-sm font-bold text-white hover:bg-red-800">Return to reports</Link>
      </section>
    </main>
  );
}
