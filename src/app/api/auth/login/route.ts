import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthDiagnostic, getLoginErrorCode, getRoleRedirect } from "@/lib/auth/login-errors";
import { isAuthProfileActive, loadAuthProfile } from "@/lib/auth/load-auth-profile";
import { createClient } from "@/lib/supabase/server";

const loginSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(1024),
});

function errorResponse(code: string, status: number) {
  return NextResponse.json({ error: code }, { status });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("invalid_input", 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return errorResponse("invalid_input", 400);

  try {
    const supabase = await createClient({ throwOnCookieWriteError: true });
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword(parsed.data);
    if (authError) {
      const code = getLoginErrorCode(authError);
      if (code !== "invalid_credentials" && code !== "email_not_confirmed") {
        console.error("Authentication provider sign-in failed", getAuthDiagnostic(authError));
      }
      return errorResponse(code, code === "invalid_credentials" ? 401 : code === "email_not_confirmed" ? 403 : 503);
    }

    const { data: profile, error: profileError } = await loadAuthProfile(supabase, authData.user.id);

    if (profileError) {
      console.error("Authentication profile lookup failed", getAuthDiagnostic(profileError));
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) console.error("Authentication cleanup after profile lookup failure failed", getAuthDiagnostic(signOutError));
      return errorResponse(profileError.code === "42501" ? "profile_permission_denied" : "profile_lookup_failed", 503);
    }

    if (!profile) {
      console.warn("Authenticated account has no WardWatch profile.");
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) console.error("Authentication cleanup after missing profile failed", getAuthDiagnostic(signOutError));
      return errorResponse("profile_missing", 403);
    }

    if (!isAuthProfileActive(profile)) {
      console.warn("Authenticated WardWatch profile is inactive.");
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) console.error("Authentication cleanup after inactive profile failed", getAuthDiagnostic(signOutError));
      return errorResponse("profile_inactive", 403);
    }

    const redirectTo = getRoleRedirect(profile.role);
    if (!redirectTo) {
      console.error("Authenticated WardWatch profile has an unsupported role.", { role: profile.role });
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) console.error("Authentication cleanup after unsupported role failed", getAuthDiagnostic(signOutError));
      return errorResponse("unsupported_role", 403);
    }

    return NextResponse.json({ redirectTo });
  } catch (error) {
    const code = getLoginErrorCode(error);
    console.error("Authentication request failed", getAuthDiagnostic(error));
    const status = code === "configuration_error" ? 500 : code === "network_error" ? 503 : 500;
    return errorResponse(code, status);
  }
}
