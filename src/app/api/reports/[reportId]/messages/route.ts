import { connection } from "next/server";
import { z, ZodError } from "zod";
import { apiError, ok } from "@/lib/api";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { createClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const messageSchema = z.object({
  body: z.string().trim().min(1).max(4000),
});

async function getParticipantReport(db: Awaited<ReturnType<typeof createClient>>, reportId: string) {
  const { data, error } = await db
    .from("reports")
    .select("id")
    .eq("id", reportId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function GET(_request: Request, { params }: { params: Promise<{ reportId: string }> }) {
  await connection();
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
    const { reportId } = await params;
    if (!uuidPattern.test(reportId)) return Response.json({ error: "Invalid report ID" }, { status: 400 });

    const db = await createClient();
    const report = await getParticipantReport(db, reportId);
    if (!report) return Response.json({ error: "Report not found" }, { status: 404 });

    const { data, error } = await db
      .from("report_messages")
      .select("id,report_id,sender_id,sender_name,sender_role,body,created_at")
      .eq("report_id", reportId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });
    if (error) throw error;
    return ok(data ?? []);
  } catch (error) {
    console.error("Could not load report conversation", {
      code: error instanceof Error && "code" in error ? error.code : undefined,
      message: error instanceof Error ? error.message : "Unknown report conversation error",
    });
    return apiError(error);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ reportId: string }> }) {
  try {
    const profile = await getCurrentProfile();
    if (!profile) return Response.json({ error: "Authentication required" }, { status: 401 });
    const { reportId } = await params;
    if (!uuidPattern.test(reportId)) return Response.json({ error: "Invalid report ID" }, { status: 400 });
    const input = messageSchema.parse(await request.json());

    const db = await createClient();
    const report = await getParticipantReport(db, reportId);
    if (!report) return Response.json({ error: "Report not found" }, { status: 404 });

    const { data, error } = await db
      .from("report_messages")
      .insert({ report_id: reportId, sender_id: profile.id, body: input.body })
      .select("id,report_id,sender_id,sender_name,sender_role,body,created_at")
      .single();
    if (error) throw error;
    return ok(data, 201);
  } catch (error) {
    if (error instanceof ZodError) return apiError(error);
    console.error("Could not send report message", {
      code: error instanceof Error && "code" in error ? error.code : undefined,
      message: error instanceof Error ? error.message : "Unknown report message error",
    });
    return apiError(error);
  }
}
