import { z } from "zod";
import { USER_ROLES } from "../../types/workflow";

export const adminDirectoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(10).max(50).default(20),
  search: z.string().trim().max(120).optional(),
  role: z.enum(USER_ROLES).optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
});

export function sanitizeDirectorySearch(value: string): string {
  return value
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

export const adminAuditQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(10).max(50).default(20),
  search: z.string().trim().max(120).optional(),
});

export function sanitizeAuditSearch(value: string): string {
  return value
    .replace(/[^\p{L}\p{N}_\s-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}
