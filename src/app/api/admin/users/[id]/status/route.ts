import { connection } from "next/server";
import { z, ZodError } from "zod";
import { apiError, ok } from "@/lib/api";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { createClient } from "@/lib/supabase/server";
import { isAdministrativeRole } from "@/lib/permissions";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const statusSchema = z.object({
  isActive: z.boolean(),
  reason: z.string().trim().min(10).max(1000),
});

async function authorizeAdmin() {
  const profile = await getCurrentProfile();
  if (!profile) return { error: Response.json({ error: "Authentication required" }, { status: 401 }) };
  if (!isAdministrativeRole(profile.role)) {
    return { error: Response.json({ error: "Administrator required" }, { status: 403 }) };
  }
  return { profile };
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const authorization = await authorizeAdmin();
    if (authorization.error) return authorization.error;
    const { id } = await params;
    if (!uuidPattern.test(id)) return Response.json({ error: "Invalid user ID" }, { status: 400 });

    const db = await createClient();
    const { data: target, error: targetError } = await db
      .from("profiles")
      .select("id")
      .eq("id", id)
      .eq("role", "CITIZEN")
      .maybeSingle();
    if (targetError) throw targetError;
    if (!target) return Response.json({ error: "Citizen account not found" }, { status: 404 });

    const { data, error } = await db
      .from("account_status_history")
      .select("id,target_id,target_name,previous_is_active,is_active,reason,actor_id,actor_name,created_at")
      .eq("target_id", id)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return ok(data ?? []);
  } catch (error) {
    console.error("Could not load Citizen account status history", {
      code: error instanceof Error && "code" in error ? error.code : undefined,
      message: error instanceof Error ? error.message : "Unknown account history error",
    });
    return apiError(error);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authorization = await authorizeAdmin();
    if (authorization.error) return authorization.error;
    const { id } = await params;
    if (!uuidPattern.test(id)) return Response.json({ error: "Invalid user ID" }, { status: 400 });

    const input = statusSchema.parse(await request.json());
    const db = await createClient();
    const { data, error } = await db.rpc("admin_set_citizen_status", {
      p_user_id: id,
      p_is_active: input.isActive,
      p_reason: input.reason,
    });
    if (error) throw error;
    return ok(data);
  } catch (error) {
    if (error instanceof ZodError) return apiError(error);
    console.error("Could not update Citizen account status", {
      code: error instanceof Error && "code" in error ? error.code : undefined,
      message: error instanceof Error ? error.message : "Unknown account status error",
    });
    return apiError(error);
  }
}
