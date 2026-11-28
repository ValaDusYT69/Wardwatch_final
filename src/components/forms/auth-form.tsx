"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function AuthForm({ mode }: { mode: "login" | "register" | "forgot" }) {
  const [message, setMessage] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const router = useRouter();

  async function submit(form: FormData) {
    setMessage(undefined);
    setLoading(true);
    try {
      const email = String(form.get("email") || "");
      const password = String(form.get("password") || "");
      const supabase = createClient();
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        setMessage(error?.message ?? "Password reset instructions sent.");
        return;
      }
      if (mode === "register") {
        const confirmPassword = String(form.get("confirmPassword") || "");
        if (password !== confirmPassword) {
          setMessage("Passwords do not match.");
          return;
        }
        if (!/[A-Za-z]/.test(password) || !/\d/.test(password) || password.length < 8) {
          setMessage("Use at least 8 characters with a letter and a number.");
          return;
        }
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: String(form.get("name") || "") } },
        });
        setMessage(error?.message ?? "Registration successful. Check your email to confirm your account.");
        return;
      }
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      const { data: profile, error: profileError } = await supabase.from("profiles").select("role,is_active").eq("id", data.user.id).single();
      if (profileError) throw profileError;
      if (!profile || !profile.is_active) throw new Error("This account is not active.");
      const destination = profile.role === "SUPER_ADMIN" ? "/super-admin/dashboard"
        : profile.role === "ADMIN" ? "/admin/dashboard"
          : profile.role === "AUTHORITY" ? "/authority/dashboard"
            : profile.role === "CITIZEN" ? "/citizen/dashboard" : undefined;
      if (!destination) throw new Error("This account has an unsupported role.");
      router.push(destination);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to complete the request.");
    } finally {
      setLoading(false);
    }
  }

  async function signInWithGoogle() {
      setMessage(undefined);
      setOauthLoading(true);
      try {
        const supabase = createClient();
        const callbackUrl = `${window.location.origin}/auth/callback`;
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: callbackUrl, queryParams: { prompt: "select_account" } },
        });
        if (error) throw error;
        if (data.url) window.location.assign(data.url);
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Google sign-in is unavailable.");
        setOauthLoading(false);
      }
  }

  return (
    <form action={submit} className="grid gap-4">
      {mode === "register" && (
        <label className="grid gap-2 text-sm font-bold text-slate-700">
          Full name
          <input required name="name" autoComplete="name" placeholder="Your full name" className="h-12 rounded-xl border border-slate-200 bg-white px-4 font-normal text-slate-950 placeholder:text-slate-400" />
        </label>
      )}
      <label className="grid gap-2 text-sm font-bold text-slate-700">
        Email address
        <input required name="email" type="email" autoComplete="email" placeholder="you@example.com" className="h-12 rounded-xl border border-slate-200 bg-white px-4 font-normal text-slate-950 placeholder:text-slate-400" />
      </label>
      {mode !== "forgot" && (
        <label className="grid gap-2 text-sm font-bold text-slate-700">
          Password
          <span className="relative">
            <input required name="password" type={showPassword ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} placeholder="At least 8 characters" className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 pr-12 font-normal text-slate-950 placeholder:text-slate-400" />
            <button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label={showPassword ? "Hide password" : "Show password"}>
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </span>
        </label>
      )}
      {mode === "register" && (
        <label className="grid gap-2 text-sm font-bold text-slate-700">
          Confirm password
          <input required name="confirmPassword" type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={8} placeholder="Repeat your password" className="h-12 rounded-xl border border-slate-200 bg-white px-4 font-normal text-slate-950 placeholder:text-slate-400" />
        </label>
      )}
      <button disabled={loading} className="primary-button mt-1 w-full disabled:cursor-not-allowed disabled:opacity-60">
        {loading && <LoaderCircle className="size-4 animate-spin" />}
        {loading ? "Please wait" : mode === "login" ? "Sign in" : mode === "register" ? "Create citizen account" : "Send reset link"}
      </button>
      {mode !== "forgot" && (
        <button type="button" disabled={oauthLoading || loading} onClick={() => void signInWithGoogle()} className="secondary-button w-full disabled:cursor-not-allowed disabled:opacity-60">
          {oauthLoading ? <LoaderCircle className="size-4 animate-spin" /> : null}
          {mode === "register" ? "Sign up with Google" : "Sign in with Google"}
        </button>
      )}
      {message && <p role="status" className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">{message}</p>}
    </form>
  );
}
