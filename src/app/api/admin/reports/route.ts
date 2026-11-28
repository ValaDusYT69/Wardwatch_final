import { connection } from "next/server";
import { ZodError } from "zod";
import { apiError, ok } from "@/lib/api";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { adminReportQuerySchema, sanitizeAdminReportSearch } from "@/lib/admin/report-query";
import { createClient } from "@/lib/supabase/server";
import { isAdministrativeRole } from "@/lib/permissions";

export async function GET(request: Request) {
  await connection();
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
    if (!isAdministrativeRole(profile.role)) return Response.json({ error: "Administrator required" }, { status: 403 });

    const parsed = adminReportQuerySchema.parse(
      Object.fromEntries(new URL(request.url).searchParams.entries()),
    );
    const search = parsed.search ? sanitizeAdminReportSearch(parsed.search) : "";
    if (parsed.search && !search) {
      return Response.json({ error: "Enter a search using letters, numbers, spaces, or hyphens" }, { status: 400 });
    }

    const db = await createClient();
    let query = db
      .from("reports")
      .select("id,reference_number,title,status,priority,created_at,category:categories(name),ward:wards(name)", { count: "exact" });

    if (search) query = query.or(`title.ilike.%${search}%,reference_number.ilike.%${search}%`);
    if (parsed.status) query = query.eq("status", parsed.status);
    if (parsed.priority) query = query.eq("priority", parsed.priority);
    if (parsed.categoryId) query = query.eq("category_id", parsed.categoryId);
    if (parsed.wardId) query = query.eq("ward_id", parsed.wardId);
    if (parsed.dateFrom) query = query.gte("created_at", `${parsed.dateFrom}T00:00:00.000Z`);
    if (parsed.dateTo) {
      const endExclusive = new Date(`${parsed.dateTo}T00:00:00.000Z`);
      endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
      query = query.lt("created_at", endExclusive.toISOString());
    }

    const start = (parsed.page - 1) * parsed.pageSize;
    const { data, error, count } = await query
      .order(parsed.sortBy, { ascending: parsed.sortOrder === "asc" })
      .range(start, start + parsed.pageSize - 1);

    if (error) {
      console.error("Could not load Admin report page", { message: error.message });
      return Response.json({ error: "Reports could not be loaded" }, { status: 500 });
    }

    return ok({
      rows: data ?? [],
      total: count ?? 0,
      page: parsed.page,
      pageSize: parsed.pageSize,
    });
  } catch (error) {
    if (error instanceof ZodError) return apiError(error);
    console.error("Could not load Admin reports", {
      message: error instanceof Error ? error.message : "Unknown Admin reports error",
    });
    return Response.json({ error: "Reports could not be loaded" }, { status: 500 });
  }
}
