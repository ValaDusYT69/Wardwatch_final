import { createClient } from "@/lib/supabase/server";
import { apiError, ok } from "@/lib/api";
import { createReportSchema } from "@/lib/validations/report";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { ZodError } from "zod";

export async function GET() {
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });

    const db = await createClient();
    let query = db.from("reports").select("*").order("created_at", { ascending: false });
    if (profile.role === "CITIZEN") query = query.eq("citizen_id", profile.id);
    const { data, error } = await query;
    if (error) {
      console.error("Could not load reports through the API", { message: error.message });
      return Response.json({ error: "Reports could not be loaded" }, { status: 500 });
    }
    return ok(data);
  } catch (error) {
    if (error instanceof ZodError) return apiError(error);
    console.error("Could not load reports through the API", {
      message: error instanceof Error ? error.message : "Unknown report query error",
    });
    return Response.json({ error: "Reports could not be loaded" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
    if (profile.role !== "CITIZEN") {
      return Response.json({ error: "Only citizens can submit reports" }, { status: 403 });
    }

    const input = createReportSchema.parse(await request.json());
    const db = await createClient();
    const duplicateSince = new Date(Date.now() - 30_000).toISOString();
    const { data: existing, error: duplicateError } = await db
      .from("reports")
      .select("id")
      .eq("citizen_id", profile.id)
      .eq("title", input.title)
      .eq("description", input.description)
      .eq("category_id", input.categoryId)
      .eq("ward_id", input.wardId)
      .eq("address", input.address)
      .eq("latitude", input.latitude)
      .eq("longitude", input.longitude)
      .eq("priority", input.severity)
      .gte("created_at", duplicateSince)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (duplicateError) {
      console.error("Could not check for duplicate report submission", {
        message: duplicateError.message,
      });
      return Response.json({ error: "The report could not be checked for duplicates" }, { status: 500 });
    }

    if (existing) {
      const { data: report, error: reportError } = await db
        .from("reports")
        .select("*")
        .eq("id", existing.id)
        .eq("citizen_id", profile.id)
        .single();
      if (reportError) {
        console.error("Could not retrieve the existing report submission", {
          message: reportError.message,
        });
        return Response.json({ error: "The existing report could not be retrieved" }, { status: 500 });
      }
      return ok(report, 200);
    }

    const { data, error } = await db
      .from("reports")
      .insert({
        title: input.title,
        description: input.description,
        category_id: input.categoryId,
        ward_id: input.wardId,
        latitude: input.latitude,
        longitude: input.longitude,
        address: input.address,
        priority: input.severity,
        citizen_id: profile.id,
        status: "SUBMITTED",
      })
      .select()
      .single();

    if (error) {
      console.error("Could not create citizen report", { message: error.message });
      return Response.json({ error: "The report could not be saved" }, { status: 500 });
    }
    return ok(data, 201);
  } catch (error) {
    if (error instanceof ZodError) return apiError(error);
    console.error("Could not create citizen report", {
      message: error instanceof Error ? error.message : "Unknown report creation error",
    });
    return Response.json({ error: "The report could not be saved" }, { status: 500 });
  }
}
