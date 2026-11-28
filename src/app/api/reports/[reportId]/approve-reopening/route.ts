import { apiError } from "@/lib/api";
import { reviewSchema } from "@/lib/validations/report";
import { routeId, rpcRoute } from "@/lib/workflow-api";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ reportId: string }> },
) {
  try {
    const { remarks } = reviewSchema.parse(await req.json());
    return rpcRoute(req, "admin_approve_reopening", "ADMIN", {
      p_report_id: await routeId(params, "reportId"),
      p_remarks: remarks,
    });
  } catch (error) {
    return apiError(error);
  }
}
