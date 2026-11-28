import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { TaskActions } from "@/components/reports/task-actions";
import { ReportConversation } from "@/components/reports/report-conversation";
import { StatusBadge } from "@/components/reports/status-badge";
import { ReportLocationMap } from "@/components/maps/report-location-map";

export default async function Task({params}:{params:Promise<{assignmentId:string}>}){
  const p=await requireRole("AUTHORITY");
  const db=await createClient();
  const {data}=await db.from("assignments").select("id,reports(id,reference_number,title,description,status,address,latitude,longitude)").eq("id",(await params).assignmentId).eq("authority_id",p.id).maybeSingle();
  if(!data)notFound();
  const report=Array.isArray(data.reports)?data.reports[0]:data.reports;
  if(!report)notFound();
  return (
    <main className="px-5 py-7 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-semibold text-slate-500">{report.reference_number}</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">{report.title}</h1></div>
        <StatusBadge status={report.status} />
      </div>
      <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-5">
          <section className="surface rounded-2xl p-5 sm:p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Issue details</p>
            <p className="mt-4 leading-7 text-slate-700">{report.description}</p>
            <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
              <div className="sm:col-span-2"><dt className="text-xs font-bold text-slate-400">Address</dt><dd className="mt-1 font-semibold text-slate-800">{report.address}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs font-bold text-slate-400">Map point</dt><dd className="mt-1 font-semibold text-slate-800">{report.latitude}, {report.longitude}</dd></div>
            </dl>
            <div className="mt-5">
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">Incident location</p>
              <ReportLocationMap latitude={Number(report.latitude)} longitude={Number(report.longitude)} />
            </div>
          </section>
          <section className="surface rounded-2xl p-5 sm:p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Work progress</p>
            <TaskActions assignmentId={data.id} reportId={report.id} status={report.status}/>
          </section>
          <ReportConversation reportId={report.id} currentUserId={p.id} />
        </div>
        <aside className="surface h-fit rounded-2xl p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Task instructions</p>
          <ol className="mt-5 grid gap-4 text-sm text-slate-600">
            <li><b className="mr-2 text-indigo-600">1</b>Accept the assigned task.</li>
            <li><b className="mr-2 text-indigo-600">2</b>Start work and upload before evidence.</li>
            <li><b className="mr-2 text-indigo-600">3</b>Complete the work and submit after evidence.</li>
            <li><b className="mr-2 text-indigo-600">4</b>Wait for independent administrative review.</li>
          </ol>
        </aside>
      </div>
    </main>
  );
}
