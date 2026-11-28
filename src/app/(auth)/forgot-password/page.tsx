import Link from "next/link";
import { KeyRound } from "lucide-react";
import { AuthForm } from "@/components/forms/auth-form";

export default function Forgot() {
  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="surface auth-card w-full max-w-md rounded-3xl p-6 sm:p-8">
        <span className="grid size-11 place-items-center rounded-xl bg-indigo-50 text-indigo-700"><KeyRound className="size-5" /></span>
        <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-950">Reset your password</h1>
        <p className="mb-6 mt-2 text-sm leading-6 text-slate-600">Enter your account email and we will send a secure recovery link.</p>
        <AuthForm mode="forgot" />
        <p className="mt-5 text-center text-sm"><Link className="font-bold text-slate-700" href="/login">Back to sign in</Link></p>
      </div>
    </main>
  );
}
