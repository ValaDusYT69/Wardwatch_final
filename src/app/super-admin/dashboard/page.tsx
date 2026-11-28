import { Suspense } from "react";
import { connection } from "next/server";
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
      <p className="text-sm font-semibold text-slate-500">Platform oversight</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Super Admin dashboard</h1>
      <p className="mt-2 text-sm text-slate-500">System-wide operational counts from the database, including appointment and application workflows.</p>
      {error ? (
        <section role="alert" className="mt-7 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">Platform statistics could not be loaded. Please retry.</section>
      ) : (
        <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => <article key={card.label} className="surface rounded-2xl p-5"><p className="text-sm font-semibold text-slate-500">{card.label}</p><p className="mt-3 text-3xl font-bold tracking-tight text-slate-950">{card.value === null ? "—" : card.value.toLocaleString()}</p></article>)}
        </div>
      )}
      <section className="surface mt-7 rounded-2xl p-5 sm:p-6">
        <h2 className="font-bold text-slate-950">Role hierarchy</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">Super Admins appoint and revoke Admins. Admins review Authority applications and assign an approved department. Citizens may apply for Authority appointments; public registration always creates a Citizen profile.</p>
      </section>
    </main>
  );
}
