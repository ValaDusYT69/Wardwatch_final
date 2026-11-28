import { connection } from "next/server";
import { ZodError, z } from "zod";
import { apiError, ok } from "@/lib/api";
import { isAdministrativeRole } from "@/lib/permissions";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { createClient } from "@/lib/supabase/server";
import {
  authorityApplicationSchemaUnavailable,
  isAuthorityApplicationSchemaMissing,
} from "@/lib/authority-applications/errors";

const querySchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "NEEDS_INFORMATION"]).optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(10).max(50).default(20),
});

export async function GET(request: Request) {
  await connection();
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
    if (!isAdministrativeRole(profile.role)) return Response.json({ error: "Administrator required" }, { status: 403 });

    const input = querySchema.parse(Object.fromEntries(new URL(request.url).searchParams.entries()));
    const db = await createClient();
    let query = db.from("authority_applications").select("*", { count: "exact" })
      .order("created_at", { ascending: false });
    if (input.status) query = query.eq("status", input.status);
    if (input.search) {
      const search = input.search.replace(/[^\p{L}\p{N}\s-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 120);
      if (!search) return Response.json({ error: "Enter a usable search term" }, { status: 400 });
      query = query.or(`organization_name.ilike.%${search}%,designation.ilike.%${search}%,official_email.ilike.%${search}%`);
    }

    const start = (input.page - 1) * input.pageSize;
    const { data, error, count } = await query.range(start, start + input.pageSize - 1);
    if (error) throw error;
    const applicationRows = data ?? [];
    const applicantIds = [...new Set(applicationRows.map((application) => application.applicant_id))];
    const departmentIds = [...new Set(applicationRows.flatMap((application) =>
      [application.department_id, application.approved_department_id].filter((id): id is string => Boolean(id)),
    ))];
    const wardIds = [...new Set(applicationRows.map((application) => application.ward_id))];
    const [profilesResult, departmentsResult, wardsResult] = await Promise.all([
      applicantIds.length ? db.from("profiles").select("id,full_name,phone").in("id", applicantIds) : Promise.resolve({ data: [], error: null }),
      departmentIds.length ? db.from("departments").select("id,name").in("id", departmentIds) : Promise.resolve({ data: [], error: null }),
      wardIds.length ? db.from("wards").select("id,name,code").in("id", wardIds) : Promise.resolve({ data: [], error: null }),
    ]);
    const relatedError = profilesResult.error ?? departmentsResult.error ?? wardsResult.error;
    if (relatedError) throw relatedError;

    const profiles = new Map((profilesResult.data ?? []).map((row) => [row.id, row]));
    const departments = new Map((departmentsResult.data ?? []).map((row) => [row.id, row.name]));
    const wards = new Map((wardsResult.data ?? []).map((row) => [row.id, row]));
    return ok({
      rows: applicationRows.map((application) => ({
        ...application,
        applicant: profiles.get(application.applicant_id) ?? null,
        department_name: departments.get(application.department_id) ?? "Unknown department",
        approved_department_name: application.approved_department_id
          ? departments.get(application.approved_department_id) ?? "Unknown department"
          : null,
        ward: wards.get(application.ward_id) ?? null,
      })),
      total: count ?? 0,
      page: input.page,
      pageSize: input.pageSize,
    });
  } catch (error) {
    if (error instanceof ZodError) return apiError(error);
    if (isAuthorityApplicationSchemaMissing(error)) return authorityApplicationSchemaUnavailable();
    console.error("Could not load Authority applications", {
      code: error instanceof Error && "code" in error ? error.code : undefined,
      message: error instanceof Error ? error.message : "Unknown application list error",
    });
    return Response.json({ error: "Authority applications could not be loaded" }, { status: 500 });
  }
}
