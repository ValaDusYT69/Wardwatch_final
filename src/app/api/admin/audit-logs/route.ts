import { connection } from "next/server";
import { ZodError } from "zod";
import { adminAuditQuerySchema, sanitizeAuditSearch } from "@/lib/admin/directory-query";
import { apiError, ok } from "@/lib/api";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { createClient } from "@/lib/supabase/server";
import { isAdministrativeRole } from "@/lib/permissions";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  await connection();
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
    if (!isAdministrativeRole(profile.role)) return Response.json({ error: "Administrator required" }, { status: 403 });

    const parsed = adminAuditQuerySchema.parse(
      Object.fromEntries(new URL(request.url).searchParams.entries()),
    );
    const search = parsed.search ? sanitizeAuditSearch(parsed.search) : "";
    if (parsed.search && !search) {
      return Response.json({ error: "Enter a search using letters, numbers, spaces, underscores, or hyphens" }, { status: 400 });
    }

    const db = await createClient();
    let query = db
      .from("audit_logs")
      .select("id,action,entity_type,entity_id,created_at", { count: "exact" })
      .order("created_at", { ascending: false });
    if (search) {
      const filters = [`action.ilike.%${search}%`, `entity_type.ilike.%${search}%`];
      if (uuidPattern.test(search)) filters.push(`entity_id.eq.${search}`);
      query = query.or(filters.join(","));
    }

    const start = (parsed.page - 1) * parsed.pageSize;
    const { data, error, count } = await query.range(start, start + parsed.pageSize - 1);
    if (error) {
      console.error("Could not load Admin audit log page", { message: error.message });
      return Response.json({ error: "Audit logs could not be loaded" }, { status: 500 });
    }
    return ok({ rows: data ?? [], total: count ?? 0, page: parsed.page, pageSize: parsed.pageSize });
  } catch (error) {
    if (error instanceof ZodError) return apiError(error);
    console.error("Could not load Admin audit logs", {
      message: error instanceof Error ? error.message : "Unknown Admin audit log error",
    });
    return Response.json({ error: "Audit logs could not be loaded" }, { status: 500 });
  }
}
