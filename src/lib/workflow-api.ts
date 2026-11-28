import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { apiError, ok } from "@/lib/api";
import { hasRequiredRole } from "@/lib/permissions";
import { z } from "zod";

export async function rpcRoute(request: Request, rpc: string, requiredRole: "ADMIN" | "AUTHORITY" | "CITIZEN", params: Record<string, unknown>) {
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
    const authorized = hasRequiredRole(profile.role, [requiredRole]);
    if (!authorized) return Response.json({ error: "Insufficient role" }, { status: 403 });
    const db = await createClient(); const { data, error } = await db.rpc(rpc, params);
    if (error) throw error; return ok(data);
  } catch (error) { return apiError(error); }
}
export async function routeId(params: Promise<Record<string,string>>, key: string) { return z.string().uuid().parse((await params)[key]); }
