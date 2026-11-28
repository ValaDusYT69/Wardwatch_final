import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { AuthForm } from "@/components/forms/auth-form";

export default function Login() {
  return (
    <main className="grid min-h-screen lg:grid-cols-[1fr_1fr]">
      <section className="auth-story hidden p-12 text-white lg:flex lg:flex-col">
        <Link href="/" className="flex items-center gap-2.5 font-bold">
          <span className="grid size-9 place-items-center rounded-xl bg-indigo-500"><ShieldCheck className="size-5" /></span>
          WardWatch
        </Link>
        <div className="my-auto max-w-md">
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-indigo-300">Account access</p>
          <h1 className="mt-4 text-4xl font-bold leading-tight">One workspace for transparent civic action.</h1>
          <p className="mt-5 leading-7 text-slate-300">Sign in to report issues, manage assignments, or oversee resolutions.</p>
        </div>
      </section>
      <section className="auth-form-panel flex items-center justify-center px-5 py-12 sm:px-8">
        <div className="surface auth-card w-full max-w-md rounded-3xl p-6 sm:p-8">
          <div className="mb-7">
            <p className="text-sm font-bold text-indigo-600">Welcome back</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Sign in</h1>
          </div>
          <AuthForm mode="login" />
          <p className="mt-5 text-center text-sm text-slate-600">
            <Link className="font-bold text-indigo-700 hover:text-indigo-800" href="/forgot-password">Forgot password?</Link>
          </p>
          <p className="mt-3 text-center text-sm text-slate-500">New to WardWatch? <Link className="font-bold text-slate-800" href="/register">Create an account</Link></p>
        </div>
      </section>
    </main>
  );
}
