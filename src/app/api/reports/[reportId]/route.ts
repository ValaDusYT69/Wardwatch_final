import { z, ZodError } from "zod";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { apiError, ok } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ reportId: string }> },
) {
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });

    const parsedId = z.string().uuid().safeParse((await params).reportId);
    if (!parsedId.success) {
      return Response.json({ error: "A valid report ID is required" }, { status: 400 });
    }

    const db = await createClient();
    let query = db
      .from("reports")
      .select("*,report_media(*),status_history(*)")
      .eq("id", parsedId.data);
    if (profile.role === "CITIZEN") query = query.eq("citizen_id", profile.id);
    const { data, error } = await query.maybeSingle();
    if (error) {
      console.error("Could not retrieve report details through the API", {
        reportId: parsedId.data,
        message: error.message,
      });
      return Response.json({ error: "Report details could not be loaded" }, { status: 500 });
    }
    if (!data) return Response.json({ error: "Report not found" }, { status: 404 });
    return ok(data);
  } catch (error) {
    if (error instanceof ZodError) return apiError(error);
    console.error("Could not retrieve report details through the API", {
      message: error instanceof Error ? error.message : "Unknown report query error",
    });
    return Response.json({ error: "Report details could not be loaded" }, { status: 500 });
  }
}
