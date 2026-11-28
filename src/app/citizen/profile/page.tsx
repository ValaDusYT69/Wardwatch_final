import { connection } from "next/server";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "@/components/forms/profile-form";

export default function CitizenProfile() {
  return (
    <Suspense fallback={<ProfileLoading />}>
      <CitizenProfileContent />
    </Suspense>
  );
}

async function CitizenProfileContent() {
  await connection();
  const p=await requireRole("CITIZEN");
  const db=await createClient();
  const {data}=await db.from("profiles").select("full_name,phone").eq("id",p.id).maybeSingle();
  return (
    <main className="px-5 py-7 sm:px-8">
      <div><p className="text-sm font-semibold text-slate-500">Account</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">My profile</h1></div>
      <section className="surface mt-7 max-w-2xl rounded-2xl p-5 sm:p-7">
        <p className="mb-6 text-sm leading-6 text-slate-600">Keep contact details current so account and reporting activity remain accurate.</p>
        <ProfileForm fullName={data?.full_name??""} phone={data?.phone??""}/>
      </section>
    </main>
  );
}

function ProfileLoading() {
  return (
    <main aria-busy="true" aria-label="Loading profile" className="px-5 py-7 sm:px-8">
      <span className="sr-only">Loading profile</span>
      <div className="h-9 w-44 animate-pulse rounded bg-slate-200" />
      <section className="surface mt-7 max-w-2xl space-y-5 rounded-2xl p-5 sm:p-7" aria-hidden="true">
        <div className="h-4 w-3/4 animate-pulse rounded bg-slate-100" />
        <div className="h-12 w-full animate-pulse rounded-xl bg-slate-100" />
        <div className="h-12 w-full animate-pulse rounded-xl bg-slate-100" />
        <div className="h-10 w-32 animate-pulse rounded-xl bg-indigo-100" />
      </section>
    </main>
  );
}
