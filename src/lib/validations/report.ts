import { z } from "zod";
const coordinate = z.number().finite();
export const createReportSchema = z.object({ title:z.string().trim().min(5).max(140), description:z.string().trim().min(20).max(4000), categoryId:z.string().uuid(), wardId:z.string().uuid(), latitude:coordinate.gte(-90).lte(90), longitude:coordinate.gte(-180).lte(180), address:z.string().trim().min(5).max(500), severity:z.enum(["LOW","NORMAL","HIGH","CRITICAL"]).default("NORMAL") });
export const reviewSchema = z.object({ remarks:z.string().trim().min(3).max(2000) });
export const decisionReasonSchema = z.object({ remarks:z.string().trim().min(10, "Please provide a meaningful reason of at least 10 characters").max(2000) });
export const assignSchema = z.object({ authorityId:z.string().uuid(), departmentId:z.string().uuid(), remarks:z.string().trim().max(2000).optional() });
export const resolutionSchema = z.object({ description:z.string().trim().min(20).max(4000) });
export type CreateReportInput = z.infer<typeof createReportSchema>;
