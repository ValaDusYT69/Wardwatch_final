import { apiError } from "@/lib/api";
import { resolutionSchema } from "@/lib/validations/report";
import { rpcRoute } from "@/lib/workflow-api";
import { z } from "zod";

const resolutionRequestSchema = z.object({
  assignmentId: z.string().uuid(),
  description: resolutionSchema.shape.description,
});

export async function POST(req: Request) {
  try {
    const body = resolutionRequestSchema.parse(await req.json());
    return rpcRoute(req, "authority_submit_resolution", "AUTHORITY", {
      p_assignment_id: body.assignmentId,
      p_description: body.description,
    });
  } catch (error) {
    return apiError(error);
  }
}
