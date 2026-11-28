import { connection } from "next/server";
import { ZodError, z } from "zod";
import { apiError, ok } from "@/lib/api";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { isMissingActiveColumn } from "@/lib/auth/load-auth-profile";
import { createClient } from "@/lib/supabase/server";

const querySchema = z.object({
  search: z.string().trim().min(1).max(120).default(""),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(10).max(50).default(20),
});

export async function GET(request: Request) {
  await connection();
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
    if (profile.role !== "SUPER_ADMIN") return Response.json({ error: "Super Admin required" }, { status: 403 });

    const input = querySchema.parse(Object.fromEntries(new URL(request.url).searchParams.entries()));
    const db = await createClient();
    const search = input.search
      ? input.search.replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s+/g, " ").slice(0, 120)
      : "";
    if (input.search && !search) {
      return Response.json({ error: "Enter a search using letters, numbers, spaces, or hyphens" }, { status: 400 });
    }
    const start = (input.page - 1) * input.pageSize;
    const fetchActivePage = () => {
      let query = db.from("profiles")
        .select("id,full_name,phone,is_active,created_at", { count: "exact" })
        .eq("role", "CITIZEN")
        .eq("is_active", true)
        .order("full_name");
      if (search) query = query.ilike("full_name", `%${search}%`);
      return query.range(start, start + input.pageSize - 1);
    };
    const fetchLegacyPage = () => {
      let query = db.from("profiles")
        .select("id,full_name,phone,created_at", { count: "exact" })
        .eq("role", "CITIZEN")
        .order("full_name");
      if (search) query = query.ilike("full_name", `%${search}%`);
      return query.range(start, start + input.pageSize - 1);
    };

    const result = await fetchActivePage();
    if (isMissingActiveColumn(result.error)) {
      console.warn("Super Admin Citizen directory is using legacy profiles schema without is_active.");
      const legacyResult = await fetchLegacyPage();
      if (legacyResult.error) throw legacyResult.error;
      return ok({
        rows: (legacyResult.data ?? []).map((user) => ({ ...user, is_active: null })),
        total: legacyResult.count ?? 0,
        page: input.page,
        pageSize: input.pageSize,
      });
    }

    const { data, error, count } = result;
    if (error) throw error;
    return ok({ rows: data ?? [], total: count ?? 0, page: input.page, pageSize: input.pageSize });
  } catch (error) {
    if (error instanceof ZodError) return apiError(error);
    console.error("Could not search eligible Citizen accounts", {
      message: error instanceof Error ? error.message : "Unknown Citizen search error",
    });
    return Response.json({ error: "Eligible users could not be searched" }, { status: 500 });
  }
}
