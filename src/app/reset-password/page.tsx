"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ResetPassword(){
  const [message,setMessage]=useState<string>();
  async function submit(form:FormData){
    const password=String(form.get("password")||"");
    if(password.length<8){setMessage("Password must be at least 8 characters.");return;}
    const db=createClient();
    const {error}=await db.auth.updateUser({password});
    setMessage(error?.message??"Password updated. You can now sign in.");
  }
  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="surface auth-card w-full max-w-md rounded-3xl p-6 sm:p-8">
        <p className="text-sm font-bold text-indigo-600">Account recovery</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Set a new password</h1>
        <form action={submit} className="mt-6 grid gap-4">
          <label className="grid gap-2 text-sm font-bold text-slate-700">New password
            <input required name="password" type="password" minLength={8} placeholder="At least 8 characters" className="h-12 rounded-xl border border-slate-200 px-4 font-normal"/>
          </label>
          <button className="primary-button w-full">Update password</button>
          {message && <p role="status" className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">{message}</p>}
        </form>
      </div>
    </main>
  );
}
