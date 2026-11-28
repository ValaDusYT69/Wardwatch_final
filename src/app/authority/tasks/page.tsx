import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/reports/status-badge";

export default async function Tasks() {
  const p = await requireRole("AUTHORITY");
  const db = await createClient();
  const { data: rows } = await db
    .from("assignments")
    .select("id,created_at,accepted_at,started_at,reports(id,reference_number,title,status,priority,address,category:categories(name),ward:wards(name))")
    .eq("authority_id", p.id)
    .order("created_at", { ascending: false });
  const tasks = rows ?? [];

  return (
    <main className="px-5 py-7 sm:px-8">
      <div><p className="text-sm font-semibold text-slate-500">Authority workspace</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">My tasks</h1></div>
      <section className="mt-7 grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {tasks.map((assignment) => {
          const report = Array.isArray(assignment.reports) ? assignment.reports[0] : assignment.reports;
          const category = Array.isArray(report?.category) ? report.category[0] : report?.category;
          const ward = Array.isArray(report?.ward) ? report.ward[0] : report?.ward;
          return (
            <Link href={`/authority/tasks/${assignment.id}`} className="surface group rounded-2xl p-5 hover:-translate-y-0.5 hover:border-indigo-200" key={assignment.id}>
              <div className="flex items-start justify-between gap-4">
                <span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-700"><ClipboardCheck className="size-5" /></span>
                <StatusBadge status={report?.status ?? "ASSIGNED"} />
              </div>
              <p className="mt-5 text-xs font-bold uppercase tracking-wider text-slate-400">{report?.reference_number}</p>
              <h2 className="mt-2 font-bold text-slate-950 group-hover:text-indigo-700">{report?.title ?? "Assigned report"}</h2>
              <p className="mt-3 text-sm text-slate-600">{category?.name ?? "Category unavailable"} · {ward?.name ?? "Ward unavailable"}</p>
              <p className="mt-2 truncate text-xs text-slate-500">{report?.address ?? "Address unavailable"}</p>
              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
                <span className="font-bold text-amber-700">{report?.priority ?? "NORMAL"}</span>
                <span className="text-slate-500">{new Date(assignment.created_at).toLocaleDateString()}</span>
              </div>
            </Link>
          );
        })}
        {!tasks.length && <div className="surface col-span-full rounded-2xl px-6 py-16 text-center"><p className="font-bold text-slate-950">No assignments yet</p><p className="mt-2 text-sm text-slate-500">New assignments will appear here.</p></div>}
      </section>
    </main>
  );
}
