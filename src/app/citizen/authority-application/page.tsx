import { Suspense } from "react";
import { connection } from "next/server";
import { AdminPageLoading } from "@/components/admin/admin-page-loading";
import { AuthorityApplicationForm } from "@/components/citizen/authority-application-form";
import { requireRole } from "@/lib/auth/require-role";

export default function CitizenAuthorityApplicationPage() {
  return <Suspense fallback={<AdminPageLoading />}><CitizenAuthorityApplicationContent /></Suspense>;
}

async function CitizenAuthorityApplicationContent() {
  await connection();
  await requireRole("CITIZEN");
  return (
    <main className="px-5 py-7 sm:px-8">
      <p className="text-sm font-semibold text-slate-500">Citizen services</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Authority application</h1>
      <AuthorityApplicationForm />
    </main>
  );
}
