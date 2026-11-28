import { connection } from "next/server";
import { ZodError, z } from "zod";
import { apiError, ok } from "@/lib/api";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { isAdministrativeRole } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const reassignmentSchema = z.object({ departmentId: z.string().uuid() });

async function authorizeAdmin(): Promise<Response | null> {
  const profile = await getCurrentProfile();
  if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
  if (!isAdministrativeRole(profile.role)) {
    return Response.json({ error: "Administrator required" }, { status: 403 });
  }
  return null;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const denied = await authorizeAdmin();
    if (denied) return denied;
    const { id } = await params;
    if (!uuidPattern.test(id)) return Response.json({ error: "Invalid Authority ID" }, { status: 400 });

    const db = await createClient();
    const [profileResult, applicationResult, appointmentHistoryResult] = await Promise.all([
      db.from("profiles").select("id,full_name,phone,is_active,department_id,created_at,role")
        .eq("id", id).maybeSingle(),
      db.from("authority_applications")
        .select("id,organization_name,designation,official_email,contact_phone,department_id,approved_department_id,ward_id,jurisdiction_description,justification,status,review_notes,reviewed_at,created_at")
        .eq("applicant_id", id).order("created_at", { ascending: false }),
      db.from("authority_appointment_history")
        .select("id,action,actor_id,actor_name,previous_department_id,department_id,created_at")
        .eq("target_id", id).order("created_at", { ascending: false }),
    ]);
    const error = profileResult.error ?? applicationResult.error ?? appointmentHistoryResult.error;
    if (error) throw error;
    if (!profileResult.data
      || (profileResult.data.role !== "AUTHORITY" && profileResult.data.role !== "CITIZEN")
      || (profileResult.data.role === "CITIZEN" && !(appointmentHistoryResult.data ?? []).length)) {
      return Response.json({ error: "Authority profile not found" }, { status: 404 });
    }

    const applicationIds = (applicationResult.data ?? []).map((application) => application.id);
    const applicationHistoryResult = applicationIds.length
      ? await db.from("authority_application_history")
        .select("id,application_id,event,from_status,to_status,changed_by,details,created_at")
        .in("application_id", applicationIds).order("created_at", { ascending: false })
      : { data: [], error: null };
    if (applicationHistoryResult.error) throw applicationHistoryResult.error;

    const assignmentsResult = await db.from("assignments")
      .select("id,report_id,department_id")
      .eq("authority_id", id);
    if (assignmentsResult.error) throw assignmentsResult.error;
    const assignmentRows = assignmentsResult.data ?? [];
    const reportsResult = assignmentRows.length
      ? await db.from("reports").select("id,title,reference_number,status")
        .in("id", assignmentRows.map((assignment) => assignment.report_id))
        .in("status", ["ASSIGNED", "ACCEPTED", "IN_PROGRESS", "RESOLUTION_SUBMITTED", "REVISION_REQUESTED", "REOPEN_REQUESTED", "REOPENED"])
      : { data: [], error: null };
    if (reportsResult.error) throw reportsResult.error;
    const reportsById = new Map((reportsResult.data ?? []).map((report) => [report.id, report]));
    const activeAssignments = assignmentRows.flatMap((assignment) => {
      const report = reportsById.get(assignment.report_id);
      return report ? [{ ...assignment, report }] : [];
    });

    return ok({
      profile: profileResult.data,
      applications: applicationResult.data ?? [],
      applicationHistory: applicationHistoryResult.data ?? [],
      appointmentHistory: appointmentHistoryResult.data ?? [],
      activeAssignments,
    });
  } catch (error) {
    console.error("Could not load Authority details", {
      message: error instanceof Error ? error.message : "Unknown Authority detail error",
    });
    return apiError(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await authorizeAdmin();
    if (denied) return denied;
    const { id } = await params;
    if (!uuidPattern.test(id)) return Response.json({ error: "Invalid Authority ID" }, { status: 400 });

    const input = reassignmentSchema.parse(await request.json());
    const db = await createClient();
    const { data, error } = await db.rpc("admin_reassign_authority", {
      p_authority_id: id,
      p_department_id: input.departmentId,
    });
    if (error) throw error;
    return ok(data);
  } catch (error) {
    if (error instanceof ZodError) return apiError(error);
    console.error("Could not reassign Authority department", {
      message: error instanceof Error ? error.message : "Unknown Authority reassignment error",
    });
    return apiError(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await authorizeAdmin();
    if (denied) return denied;
    const { id } = await params;
    if (!uuidPattern.test(id)) return Response.json({ error: "Invalid Authority ID" }, { status: 400 });

    const db = await createClient();
    const { data, error } = await db.rpc("admin_revoke_authority", { p_authority_id: id });
    if (error) throw error;
    return ok(data);
  } catch (error) {
    console.error("Could not revoke Authority appointment", {
      message: error instanceof Error ? error.message : "Unknown Authority revocation error",
    });
    return apiError(error);
  }
}
