import { ZodError } from "zod";
import { apiError, getApiErrorInfo, ok } from "@/lib/api";
import { authorityApplicationReviewSchema } from "@/lib/authority-applications/validation";
import { isAdministrativeRole } from "@/lib/permissions";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { createClient } from "@/lib/supabase/server";
import {
  authorityApplicationSchemaUnavailable,
  isAuthorityApplicationSchemaMissing,
} from "@/lib/authority-applications/errors";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request, { params }: { params: Promise<{ applicationId: string }> }) {
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
    if (!isAdministrativeRole(profile.role)) return Response.json({ error: "Administrator required" }, { status: 403 });
    const { applicationId } = await params;
    if (!uuidPattern.test(applicationId)) return Response.json({ error: "Invalid application ID" }, { status: 400 });

    const input = authorityApplicationReviewSchema.parse(await request.json());
    const db = await createClient();
    const { data, error } = await db.rpc("review_authority_application", {
      p_application_id: applicationId,
      p_decision: input.decision,
      p_review_notes: input.reviewNotes || null,
      p_final_department_id: input.finalDepartmentId ?? null,
    });
    if (error) throw error;
    return ok(data);
  } catch (error) {
    if (error instanceof ZodError) return apiError(error);
    const errorInfo = getApiErrorInfo(error);
    console.error("Could not review Authority application", {
      message: errorInfo.message,
      code: errorInfo.code,
      details: errorInfo.details,
      hint: errorInfo.hint,
    });
    if (isAuthorityApplicationSchemaMissing(error)) return authorityApplicationSchemaUnavailable();
    return apiError(error);
  }
}
