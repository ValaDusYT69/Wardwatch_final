import { z } from "zod";

export const authorityApplicationInputSchema = z.object({
  organizationName: z.string().trim().min(2).max(160),
  designation: z.string().trim().min(2).max(120),
  officialEmail: z.email().max(254),
  contactPhone: z.string().trim().min(5).max(40),
  departmentId: z.uuid(),
  wardId: z.uuid(),
  jurisdictionDescription: z.string().trim().min(10).max(1000),
  justification: z.string().trim().min(20).max(3000),
});

export const authorityApplicationReviewSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED", "NEEDS_INFORMATION"]),
  reviewNotes: z.string().trim().max(2000).optional().default(""),
  finalDepartmentId: z.uuid().optional(),
}).superRefine((value, context) => {
  if (value.decision === "APPROVED" && !value.finalDepartmentId) {
    context.addIssue({
      code: "custom",
      path: ["finalDepartmentId"],
      message: "Choose the final department before approving.",
    });
  }
  if (value.decision !== "APPROVED" && value.reviewNotes.length < 10) {
    context.addIssue({
      code: "custom",
      path: ["reviewNotes"],
      message: "Review remarks must be at least 10 characters.",
    });
  }
});
