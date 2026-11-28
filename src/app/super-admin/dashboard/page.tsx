import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { ArrowUpRight, Crown } from "lucide-react";
import { AnimatedMetric } from "@/components/dashboard/animated-metric";
import { AdminPageLoading } from "@/components/admin/admin-page-loading";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";

export default function SuperAdminDashboardPage() {
  return <Suspense fallback={<AdminPageLoading />}><SuperAdminDashboardContent /></Suspense>;
}

async function SuperAdminDashboardContent() {
  await connection();
  await requireRole("SUPER_ADMIN");
  const db = await createClient();
  const [admins, authorities, pendingApplications, departments, reports] = await Promise.all([
    db.from("profiles").select("id", { count: "exact", head: true }).eq("role", "ADMIN"),
    db.from("profiles").select("id", { count: "exact", head: true }).eq("role", "AUTHORITY"),
    db.from("authority_applications").select("id", { count: "exact", head: true }).eq("status", "PENDING"),
    db.from("departments").select("id", { count: "exact", head: true }),
    db.from("reports").select("id", { count: "exact", head: true }),
  ]);
  const error = admins.error ?? authorities.error ?? pendingApplications.error ?? departments.error ?? reports.error;
  const cards = [
    { label: "Administrator accounts", value: admins.count },
    { label: "Authority accounts", value: authorities.count },
    { label: "Pending Authority applications", value: pendingApplications.count },
    { label: "Departments", value: departments.count },
    { label: "Total reports", value: reports.count },
  ];

  return (
    <main className="px-5 py-7 sm:px-8">
      <section className="portal-welcome grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div>
          <p className="welcome-kicker text-xs font-extrabold uppercase tracking-[0.18em]">Executive governance</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Steward the systems behind civic action.</h1>
          <p className="welcome-copy mt-3 max-w-2xl text-sm leading-6 sm:text-base">A platform-wide view of appointments, departments, reports, and the work entrusted to WardWatch.</p>
          <Link className="primary-button mt-6 bg-white text-slate-900 hover:bg-slate-100" href="/super-admin/admins">
            Manage Admin appointments <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="welcome-icon mx-auto grid size-24 place-items-center rounded-[1.7rem] lg:mr-6 lg:size-28" aria-hidden="true">
          <Crown className="size-10" />
        </div>
      </section>
      <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
        <span className="inline-block size-1.5 rounded-full bg-violet-500" />
        System-wide counts are sourced from the database.
      </div>
      {error ? (
        <section role="alert" className="mt-7 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">Platform statistics could not be loaded. Please retry.</section>
      ) : (
        <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => <article key={card.label} className="surface metric-card rounded-2xl p-5"><p className="text-sm font-semibold text-slate-500">{card.label}</p><p className="mt-3 text-3xl font-bold tracking-tight text-slate-950">{card.value === null ? "—" : <AnimatedMetric value={card.value} />}</p></article>)}
        </div>
      )}
      <section className="surface mt-7 rounded-2xl p-5 sm:p-6">
        <h2 className="font-bold text-slate-950">Role hierarchy</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">Super Admins appoint and revoke Admins. Admins review Authority applications and assign an approved department. Citizens may apply for Authority appointments; public registration always creates a Citizen profile.</p>
      </section>
    </main>
  );
}
