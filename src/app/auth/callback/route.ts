import { NextResponse } from "next/server";
import { getAuthDiagnostic, getLoginErrorCode, getRoleRedirect } from "@/lib/auth/login-errors";
import { isAuthProfileActive, loadAuthProfile } from "@/lib/auth/load-auth-profile";
import { createClient } from "@/lib/supabase/server";

function loginRedirect(requestUrl: URL, error?: string) {
  const destination = new URL("/login", requestUrl.origin);
  if (error) destination.searchParams.set("error", error);
  return NextResponse.redirect(destination);
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const oauthError = requestUrl.searchParams.get("error");

  if (oauthError) {
    return loginRedirect(requestUrl, oauthError === "access_denied" ? "oauth_cancelled" : "oauth_failed");
  }
  if (!code) {
    return loginRedirect(requestUrl, "missing_oauth_code");
  }

  try {
    const supabase = await createClient({ throwOnCookieWriteError: true });
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) throw exchangeError;
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) throw authError ?? new Error("Session user unavailable");
    const { data: profile, error: profileError } = await loadAuthProfile(supabase, authData.user.id);
    if (profileError) {
      console.error("OAuth profile lookup failed", getAuthDiagnostic(profileError));
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) console.error("OAuth cleanup after profile lookup failure failed", getAuthDiagnostic(signOutError));
      return loginRedirect(requestUrl, profileError.code === "42501" ? "profile_permission_denied" : "profile_lookup_failed");
    }
    if (!profile) {
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) console.error("OAuth cleanup after missing profile failed", getAuthDiagnostic(signOutError));
      return loginRedirect(requestUrl, "profile_missing");
    }
    if (!isAuthProfileActive(profile)) {
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) console.error("OAuth cleanup after inactive profile failed", getAuthDiagnostic(signOutError));
      return loginRedirect(requestUrl, "profile_inactive");
    }
    const destination = getRoleRedirect(profile.role);
    if (!destination) {
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) console.error("OAuth cleanup after unsupported role failed", getAuthDiagnostic(signOutError));
      return loginRedirect(requestUrl, "unsupported_role");
    }
    return NextResponse.redirect(new URL(destination, requestUrl.origin));
  } catch (error) {
    console.error("OAuth callback failed", getAuthDiagnostic(error));
    const code = getLoginErrorCode(error);
    return loginRedirect(
      requestUrl,
      code === "configuration_error" || code === "session_cookie_failure" || code === "network_error"
        ? code
        : "oauth_failed",
    );
  }
}
