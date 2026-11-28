import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { AuthForm } from "@/components/forms/auth-form";

export default function Register() {
  return (
    <main className="grid min-h-screen lg:grid-cols-[1fr_1fr]">
      <section className="auth-story hidden p-12 text-white lg:flex lg:flex-col">
        <Link href="/" className="flex items-center gap-2.5 font-bold"><span className="grid size-9 place-items-center rounded-xl bg-indigo-500"><ShieldCheck className="size-5" /></span>WardWatch</Link>
        <div className="my-auto max-w-md">
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-indigo-300">Citizen account</p>
          <h1 className="mt-4 text-4xl font-bold leading-tight">Help improve the place you call home.</h1>
          <p className="mt-5 leading-7 text-slate-300">Create reports, attach evidence and follow every verified step.</p>
        </div>
      </section>
      <section className="auth-form-panel flex items-center justify-center px-5 py-12 sm:px-8">
        <div className="surface auth-card w-full max-w-md rounded-3xl p-6 sm:p-8">
          <p className="text-sm font-bold text-indigo-600">Get started</p>
          <h1 className="mt-2 mb-7 text-3xl font-bold tracking-tight text-slate-950">Create a citizen account</h1>
          <AuthForm mode="register" />
          <p className="mt-5 text-center text-sm text-slate-500">Already have an account? <Link className="font-bold text-slate-800" href="/login">Sign in</Link></p>
        </div>
      </section>
    </main>
  );
}
