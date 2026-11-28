import { apiError, ok } from "@/lib/api";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { createClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
    if (profile.role !== "SUPER_ADMIN") return Response.json({ error: "Super Admin required" }, { status: 403 });
    const { id } = await params;
    if (!uuidPattern.test(id)) return Response.json({ error: "Invalid user ID" }, { status: 400 });

    const db = await createClient();
    const { data, error } = await db.rpc("appoint_admin", { p_user_id: id });
    if (error) throw error;
    return ok(data, 201);
  } catch (error) {
    console.error("Could not appoint Admin account", {
      message: error instanceof Error ? error.message : "Unknown Admin appointment error",
    });
    return apiError(error);
  }
}
