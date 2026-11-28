import { z } from "zod";
import { PRIORITIES, REPORT_STATUSES } from "../../types/workflow";

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(
  (value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
  },
  "Enter a valid date",
);

export const adminReportQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(10).max(50).default(20),
  search: z.string().trim().max(120).optional(),
  status: z.enum(REPORT_STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  categoryId: z.string().uuid().optional(),
  wardId: z.string().uuid().optional(),
  dateFrom: dateOnly.optional(),
  dateTo: dateOnly.optional(),
  sortBy: z.enum(["created_at", "reference_number", "title", "status", "priority"]).default("created_at"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
}).superRefine((query, context) => {
  if (query.dateFrom && query.dateTo && query.dateFrom > query.dateTo) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["dateTo"],
      message: "End date must be on or after the start date",
    });
  }
});

export function sanitizeAdminReportSearch(value: string): string {
  return value
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}
