import type { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;
type AuthProfile = { role: string; is_active?: boolean | null };
type AuthProfileLoadResult = {
  data: AuthProfile | null;
  error: { code: string; message: string } | null;
};

export function isAuthProfileActive(profile: AuthProfile): boolean {
  return profile.is_active !== false;
}

export function isMissingActiveColumn(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  return "code" in error
    && error.code === "42703"
    && "message" in error
    && typeof error.message === "string"
    && /\bis_active\b/.test(error.message);
}

export async function loadAuthProfile(
  supabase: SupabaseServerClient,
  userId: string,
): Promise<AuthProfileLoadResult> {
  const result = await supabase
    .from("profiles")
    .select("role,is_active")
    .eq("id", userId)
    .maybeSingle();

  if (result.error && isMissingActiveColumn(result.error)) {
    console.warn("Auth profile schema is missing profiles.is_active; using role-only compatibility query.", {
      code: result.error.code,
    });
    const fallback = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();
    return {
      data: fallback.data ? { role: fallback.data.role } : null,
      error: fallback.error,
    };
  }

  return {
    data: result.data ? { role: result.data.role, is_active: result.data.is_active } : null,
    error: result.error,
  };
}
