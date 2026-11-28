import { connection } from "next/server";
import { apiError, ok } from "@/lib/api";
import { isAdministrativeRole } from "@/lib/permissions";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { createClient } from "@/lib/supabase/server";
import {
  authorityApplicationSchemaUnavailable,
  isAuthorityApplicationSchemaMissing,
} from "@/lib/authority-applications/errors";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(_request: Request, { params }: { params: Promise<{ applicationId: string }> }) {
  await connection();
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
    if (!isAdministrativeRole(profile.role)) return Response.json({ error: "Administrator required" }, { status: 403 });
    const { applicationId } = await params;
    if (!uuidPattern.test(applicationId)) return Response.json({ error: "Invalid application ID" }, { status: 400 });

    const db = await createClient();
    const { data: application, error } = await db.from("authority_applications")
      .select("*").eq("id", applicationId).maybeSingle();
    if (error) throw error;
    if (!application) return Response.json({ error: "Authority application not found" }, { status: 404 });

    const [applicantResult, historyResult] = await Promise.all([
      db.from("profiles").select("id,full_name,phone").eq("id", application.applicant_id).maybeSingle(),
      db.from("authority_application_history")
        .select("id,event,from_status,to_status,changed_by,details,created_at")
        .eq("application_id", applicationId).order("created_at", { ascending: false }),
    ]);
    if (applicantResult.error) throw applicantResult.error;
    if (historyResult.error) throw historyResult.error;
    return ok({ application, applicant: applicantResult.data, history: historyResult.data ?? [] });
  } catch (error) {
    console.error("Could not load Authority application detail", {
      message: error instanceof Error ? error.message : "Unknown application detail error",
    });
    if (isAuthorityApplicationSchemaMissing(error)) return authorityApplicationSchemaUnavailable();
    console.error("Could not load Authority application detail", {
      code: error instanceof Error && "code" in error ? error.code : undefined,
      message: error instanceof Error ? error.message : "Unknown application detail error",
    });
    return apiError(error);
  }
}
