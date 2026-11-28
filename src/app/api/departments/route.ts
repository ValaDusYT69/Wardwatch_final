import { z, ZodError } from "zod";
import { apiError, ok } from "@/lib/api";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { createClient } from "@/lib/supabase/server";
import { isAdministrativeRole } from "@/lib/permissions";

export async function GET() {
  try {
    const db = await createClient();
    const { data, error } = await db.from("departments").select("id,name").order("name");
    if (error) {
      console.error("Could not load departments through the API", { message: error.message });
      return Response.json({ error: "Departments could not be loaded" }, { status: 500 });
    }
    return ok(data ?? []);
  } catch (error) {
    console.error("Could not load departments through the API", {
      message: error instanceof Error ? error.message : "Unknown departments query error",
    });
    return Response.json({ error: "Departments could not be loaded" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
    if (!isAdministrativeRole(profile.role)) return Response.json({ error: "Administrator required" }, { status: 403 });

    const input = z.object({
      name: z.string().trim().min(2).max(120),
      description: z.string().trim().max(1000).optional(),
    }).parse(await request.json());
    const db = await createClient();
    const { data, error } = await db.from("departments").insert(input).select("id,name,description").single();
    if (error?.code === "23505") {
      return Response.json({ error: "A department with this name already exists" }, { status: 409 });
    }
    if (error) {
      console.error("Could not create Admin department", { message: error.message });
      return Response.json({ error: "Department could not be created" }, { status: 500 });
    }
    return ok(data, 201);
  } catch (error) {
    if (error instanceof ZodError) return apiError(error);
    console.error("Could not create Admin department", {
      message: error instanceof Error ? error.message : "Unknown department creation error",
    });
    return Response.json({ error: "Department could not be created" }, { status: 500 });
  }
}
