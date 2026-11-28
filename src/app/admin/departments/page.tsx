import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { AdminPageLoading } from "@/components/admin/admin-page-loading";
import { DepartmentForm } from "@/components/admin/department-form";

export default function AdminDepartments() {
  return (
    <Suspense fallback={<AdminPageLoading />}>
      <AdminDepartmentsContent />
    </Suspense>
  );
}

async function AdminDepartmentsContent() {
  await connection();
  await requireRole("ADMIN");
  const db = await createClient();
  const { data, error } = await db.from("departments").select("id,name,description").order("name");
  if (error) {
    console.error("Could not load Admin departments", { message: error.message });
  }
  return (
    <main className="px-5 py-7 sm:px-8">
      <div><p className="text-sm font-semibold text-slate-500">Administration</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Departments</h1></div>
      <div className="mt-7 max-w-2xl"><DepartmentForm /></div>
      {error ? (
        <section role="alert" className="mt-7 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
          Departments could not be loaded. Refresh the page to try again.
        </section>
      ) : data?.length ? (
        <div className="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.map((item) => (
            <article key={item.id} className="surface rounded-2xl p-5">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">Department</span>
              <h2 className="mt-3 font-bold text-slate-950">{item.name}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{item.description || "No description provided."}</p>
            </article>
          ))}
        </div>
      ) : (
        <section className="surface mt-7 rounded-2xl px-6 py-14 text-center">
          <h2 className="font-bold text-slate-950">No departments yet</h2>
          <p className="mt-2 text-sm text-slate-500">Add a department to make it available for report assignment.</p>
        </section>
      )}
    </main>
  );
}
