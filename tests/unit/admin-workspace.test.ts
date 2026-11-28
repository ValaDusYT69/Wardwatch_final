import { describe, expect, it } from "vitest";
import {
  adminReportQuerySchema,
  sanitizeAdminReportSearch,
} from "../../src/lib/admin/report-query";
import {
  adminAuditQuerySchema,
  adminDirectoryQuerySchema,
  sanitizeAuditSearch,
} from "../../src/lib/admin/directory-query";
import { buildAdminReportStatistics } from "../../src/lib/admin/report-statistics";
import { decisionReasonSchema } from "../../src/lib/validations/report";

describe("Admin report filters", () => {
  it("accepts supported server-side filters and defaults to exact-count pagination", () => {
    expect(adminReportQuerySchema.parse({
      status: "UNDER_REVIEW",
      priority: "HIGH",
      page: "3",
      pageSize: "50",
      dateFrom: "2026-01-01",
      dateTo: "2026-01-31",
    })).toMatchObject({
      status: "UNDER_REVIEW",
      priority: "HIGH",
      page: 3,
      pageSize: 50,
      sortBy: "created_at",
      sortOrder: "desc",
    });
  });

  it("rejects invalid date ranges, status values, and unsafe search syntax", () => {
    expect(adminReportQuerySchema.safeParse({ dateFrom: "2026-02-01", dateTo: "2026-01-01" }).success).toBe(false);
    expect(adminReportQuerySchema.safeParse({ status: "NOT_A_STATUS" }).success).toBe(false);
    expect(sanitizeAdminReportSearch("WW-2026),title.ilike.%x%")).toBe("WW-2026titleilikex");
  });
});

describe("Admin directory filters", () => {
  it("limits user and audit page sizes to supported values", () => {
    expect(adminDirectoryQuerySchema.safeParse({ pageSize: "20", role: "AUTHORITY" }).success).toBe(true);
    expect(adminDirectoryQuerySchema.safeParse({ pageSize: "500" }).success).toBe(false);
    expect(adminAuditQuerySchema.safeParse({ page: "2", pageSize: "20" }).success).toBe(true);
    expect(sanitizeAuditSearch("REPORT_VERIFIED,entity.eq.x")).toBe("REPORT_VERIFIEDentityeqx");
  });
});

describe("Admin report statistics", () => {
  it("builds workflow KPIs from exact database counts rather than a limited report sample", () => {
    const metrics = buildAdminReportStatistics({
      total: 1_482,
      statusCounts: [
        { name: "SUBMITTED", count: 160 },
        { name: "UNDER_REVIEW", count: 40 },
        { name: "VERIFIED", count: 100 },
        { name: "ASSIGNED", count: 55 },
        { name: "ACCEPTED", count: 30 },
        { name: "IN_PROGRESS", count: 110 },
        { name: "RESOLUTION_SUBMITTED", count: 20 },
        { name: "REVISION_REQUESTED", count: 15 },
        { name: "RESOLVED", count: 900 },
      ],
      priorityCounts: [{ name: "HIGH", count: 300 }],
      categoryCounts: [{ name: "Roads", count: 800 }],
    });

    expect(metrics.total).toBe(1_482);
    expect(metrics.summary.find((item) => item.label === "Pending verification")?.value).toBe(200);
    expect(metrics.summary.find((item) => item.label === "In progress")?.value).toBe(110);
    expect(metrics.summary.find((item) => item.label === "Resolution submitted")?.value).toBe(20);
    expect(metrics.summary.find((item) => item.label === "Resolved")?.value).toBe(900);
    expect(metrics.priorityCounts.find((item) => item.name === "HIGH")?.count).toBe(300);
    expect(metrics.statusCounts.find((item) => item.name === "REJECTED")?.count).toBe(0);
  });
});

describe("Admin decision reasons", () => {
  it("requires a meaningful reason for rejection and revision requests", () => {
    expect(decisionReasonSchema.safeParse({ remarks: "Not enough" }).success).toBe(true);
    expect(decisionReasonSchema.safeParse({ remarks: "Too short" }).success).toBe(false);
    expect(decisionReasonSchema.safeParse({ remarks: "   Detailed reason   " }).success).toBe(true);
  });
});
