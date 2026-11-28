import { connection } from "next/server";
import { ZodError } from "zod";
import { adminDirectoryQuerySchema, sanitizeDirectorySearch } from "@/lib/admin/directory-query";
import { apiError, ok } from "@/lib/api";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { createClient } from "@/lib/supabase/server";
import { isAdministrativeRole } from "@/lib/permissions";

export async function GET(request: Request) {
  await connection();
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
    if (!isAdministrativeRole(profile.role)) return Response.json({ error: "Administrator required" }, { status: 403 });

    const parsed = adminDirectoryQuerySchema.parse(
      Object.fromEntries(new URL(request.url).searchParams.entries()),
    );
    const search = parsed.search ? sanitizeDirectorySearch(parsed.search) : "";
    if (parsed.search && !search) {
      return Response.json({ error: "Enter a search using letters, numbers, spaces, or hyphens" }, { status: 400 });
    }

    const db = await createClient();
    let query = db
      .from("profiles")
      .select("id,full_name,role,phone,created_at", { count: "exact" })
      .order("full_name", { ascending: true });
    if (search) query = query.ilike("full_name", `%${search}%`);
    if (parsed.role) query = query.eq("role", parsed.role);

    const start = (parsed.page - 1) * parsed.pageSize;
    const { data, error, count } = await query.range(start, start + parsed.pageSize - 1);
    if (error) {
      console.error("Could not load Admin user page", { message: error.message });
      return Response.json({ error: "Users could not be loaded" }, { status: 500 });
    }
    return ok({ rows: data ?? [], total: count ?? 0, page: parsed.page, pageSize: parsed.pageSize });
  } catch (error) {
    if (error instanceof ZodError) return apiError(error);
    console.error("Could not load Admin users", {
      message: error instanceof Error ? error.message : "Unknown Admin users error",
    });
    return Response.json({ error: "Users could not be loaded" }, { status: 500 });
  }
}
