import { connection } from "next/server";
import { ZodError } from "zod";
import { apiError, ok } from "@/lib/api";
import {
  authorityApplicationInputSchema,
} from "@/lib/authority-applications/validation";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { createClient } from "@/lib/supabase/server";
import {
  authorityApplicationSchemaUnavailable,
  isAuthorityApplicationSchemaMissing,
} from "@/lib/authority-applications/errors";

function rpcInput(input: ReturnType<typeof authorityApplicationInputSchema.parse>) {
  return {
    p_organization_name: input.organizationName,
    p_designation: input.designation,
    p_official_email: input.officialEmail,
    p_contact_phone: input.contactPhone,
    p_department_id: input.departmentId,
    p_ward_id: input.wardId,
    p_jurisdiction_description: input.jurisdictionDescription,
    p_justification: input.justification,
  };
}

export async function GET() {
  await connection();
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
    if (profile.role !== "CITIZEN") return Response.json({ error: "Citizen access required" }, { status: 403 });

    const db = await createClient();
    const [applicationResult, departmentsResult, wardsResult] = await Promise.all([
      db.from("authority_applications").select("*").eq("applicant_id", profile.id)
        .order("created_at", { ascending: false }).limit(1).maybeSingle(),
      db.from("departments").select("id,name").order("name"),
      db.from("wards").select("id,name,code").order("name"),
    ]);
    const error = applicationResult.error ?? departmentsResult.error ?? wardsResult.error;
    if (error) {
      console.error("Could not load Citizen Authority application", { message: error.message });
      if (isAuthorityApplicationSchemaMissing(error)) return authorityApplicationSchemaUnavailable();
      return Response.json({ error: "Authority application information could not be loaded" }, { status: 500 });
    }

    const historyResult = applicationResult.data
      ? await db.from("authority_application_history").select("id,event,from_status,to_status,changed_by,details,created_at")
        .eq("application_id", applicationResult.data.id).order("created_at", { ascending: false })
      : { data: [], error: null };
    if (historyResult.error) {
      console.error("Could not load Authority application history", { message: historyResult.error.message });
      if (isAuthorityApplicationSchemaMissing(historyResult.error)) return authorityApplicationSchemaUnavailable();
      return Response.json({ error: "Application history could not be loaded" }, { status: 500 });
    }
    return ok({
      application: applicationResult.data,
      history: historyResult.data ?? [],
      departments: departmentsResult.data ?? [],
      wards: wardsResult.data ?? [],
    });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
    if (profile.role !== "CITIZEN") return Response.json({ error: "Citizen access required" }, { status: 403 });

    const input = authorityApplicationInputSchema.parse(await request.json());
    const db = await createClient();
    const { data, error } = await db.rpc("submit_authority_application", rpcInput(input));
    if (error) throw error;
    return ok(data, 201);
  } catch (error) {
    if (error instanceof ZodError) return apiError(error);
    if (isAuthorityApplicationSchemaMissing(error)) return authorityApplicationSchemaUnavailable();
    console.error("Could not submit Authority application", {
      message: error instanceof Error ? error.message : "Unknown application submission error",
    });
    return apiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
    if (profile.role !== "CITIZEN") return Response.json({ error: "Citizen access required" }, { status: 403 });

    const body = await request.json() as { applicationId?: unknown };
    const applicationId = body.applicationId;
    if (typeof applicationId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(applicationId)) {
      return Response.json({ error: "A valid applicationId is required" }, { status: 400 });
    }
    const input = authorityApplicationInputSchema.parse(body);
    const db = await createClient();
    const { data, error } = await db.rpc("resubmit_authority_application", {
      p_application_id: applicationId,
      ...rpcInput(input),
    });
    if (error) throw error;
    return ok(data);
  } catch (error) {
    if (error instanceof ZodError) return apiError(error);
    if (isAuthorityApplicationSchemaMissing(error)) return authorityApplicationSchemaUnavailable();
    console.error("Could not resubmit Authority application", {
      message: error instanceof Error ? error.message : "Unknown application resubmission error",
    });
    return apiError(error);
  }
}
