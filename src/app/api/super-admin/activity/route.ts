import { connection } from "next/server";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { createClient } from "@/lib/supabase/server";
import { apiError, ok } from "@/lib/api";

export async function GET() {
  await connection();
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
    if (profile.role !== "SUPER_ADMIN") return Response.json({ error: "Super Admin required" }, { status: 403 });

    const db = await createClient();
    const [appointments, auditEvents] = await Promise.all([
      db.from("admin_appointment_history")
        .select("id,target_id,target_name,action,actor_id,actor_name,created_at")
        .order("created_at", { ascending: false }).limit(100),
      db.from("audit_logs")
        .select("id,actor_id,action,entity_type,entity_id,metadata,created_at")
        .order("created_at", { ascending: false }).limit(100),
    ]);
    const error = appointments.error ?? auditEvents.error;
    if (error) {
      console.error("Could not load Super Admin activity", { message: error.message });
      return Response.json({ error: "System activity could not be loaded" }, { status: 500 });
    }

    const items = [
      ...(appointments.data ?? []).map((item) => ({
        id: `appointment-${item.id}`,
        action: item.action,
        actor: item.actor_name,
        target: item.target_name,
        entity: "Admin appointment",
        created_at: item.created_at,
      })),
      ...(auditEvents.data ?? []).map((item) => ({
        id: `audit-${item.id}`,
        action: item.action,
        actor: item.actor_id,
        target: item.entity_id,
        entity: item.entity_type,
        created_at: item.created_at,
      })),
    ].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 100);
    return ok(items);
  } catch (error) {
    console.error("Could not load Super Admin activity", {
      message: error instanceof Error ? error.message : "Unknown Super Admin activity error",
    });
    return apiError(error);
  }
}
