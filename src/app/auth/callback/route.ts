import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const redirects: Record<string, string> = {
  SUPER_ADMIN: "/super-admin/dashboard",
  ADMIN: "/admin/dashboard",
  AUTHORITY: "/authority/dashboard",
  CITIZEN: "/citizen/dashboard",
};

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const oauthError = requestUrl.searchParams.get("error");

  if (oauthError) {
    return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(oauthError)}`, requestUrl.origin));
  }
  if (!code) {
    return NextResponse.redirect(new URL("/login?error=missing_oauth_code", requestUrl.origin));
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) throw authError ?? new Error("Session user unavailable");
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role,is_active")
      .eq("id", authData.user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile || !profile.is_active || !redirects[profile.role]) {
      return NextResponse.redirect(new URL("/login?error=profile_not_ready", requestUrl.origin));
    }
    const destination = redirects[profile.role];
    return NextResponse.redirect(new URL(destination, requestUrl.origin));
  } catch (error) {
    const message = error instanceof Error ? error.message : "oauth_callback_failed";
    return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(message)}`, requestUrl.origin));
  }
}
