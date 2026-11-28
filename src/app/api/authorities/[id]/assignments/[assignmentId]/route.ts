import { ZodError, z } from "zod";
import { apiError, ok } from "@/lib/api";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { isAdministrativeRole } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const inputSchema = z.object({ authorityId: z.string().uuid() });

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; assignmentId: string }> },
) {
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
    if (!isAdministrativeRole(profile.role)) {
      return Response.json({ error: "Administrator required" }, { status: 403 });
    }

    const { id, assignmentId } = await params;
    if (!uuidPattern.test(id) || !uuidPattern.test(assignmentId)) {
      return Response.json({ error: "Invalid Authority or assignment ID" }, { status: 400 });
    }
    const input = inputSchema.parse(await request.json());
    if (input.authorityId === id) {
      return Response.json({ error: "Choose a different Authority" }, { status: 400 });
    }

    const db = await createClient();
    const { data: assignment, error: assignmentError } = await db
      .from("assignments").select("id,authority_id").eq("id", assignmentId).maybeSingle();
    if (assignmentError) throw assignmentError;
    if (!assignment || assignment.authority_id !== id) {
      return Response.json({ error: "Active assignment not found for this Authority" }, { status: 404 });
    }

    const { data, error } = await db.rpc("admin_reassign_authority_assignment", {
      p_assignment_id: assignmentId,
      p_authority_id: input.authorityId,
      p_expected_authority_id: id,
    });
    if (error) throw error;
    return ok(data);
  } catch (error) {
    if (error instanceof ZodError) return apiError(error);
    console.error("Could not reassign active Authority task", {
      message: error instanceof Error ? error.message : "Unknown task reassignment error",
    });
    return apiError(error);
  }
}
