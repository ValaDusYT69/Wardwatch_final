import { apiError } from "@/lib/api";
import { assignSchema } from "@/lib/validations/report";
import { routeId, rpcRoute } from "@/lib/workflow-api";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ reportId: string }> },
) {
  try {
    const input = assignSchema.parse(await req.json());
    return rpcRoute(req, "admin_assign_report", "ADMIN", {
      p_report_id: await routeId(params, "reportId"),
      p_authority_id: input.authorityId,
      p_department_id: input.departmentId,
      p_remarks: input.remarks ?? null,
    });
  } catch (error) {
    return apiError(error);
  }
}
