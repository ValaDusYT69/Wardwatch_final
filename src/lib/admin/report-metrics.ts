import "server-only";
import { PRIORITIES, REPORT_STATUSES } from "@/types/workflow";
import { createClient } from "@/lib/supabase/server";
import { buildAdminReportStatistics } from "@/lib/admin/report-statistics";

type AdminDatabase = Awaited<ReturnType<typeof createClient>>;

export type AdminReportMetrics = {
  total: number;
  statusCounts: Array<{ name: string; count: number }>;
  priorityCounts: Array<{ name: string; count: number }>;
  categoryCounts: Array<{ name: string; count: number }>;
  summary: Array<{ label: string; value: number; detail: string }>;
};

export type AdminReportMetricsResult =
  | { ok: true; data: AdminReportMetrics }
  | { ok: false; errors: string[] };

export async function getAdminReportMetrics(
  db: AdminDatabase,
): Promise<AdminReportMetricsResult> {
  const [totalResult, statuses, priorities, categoriesResult] = await Promise.all([
    db.from("reports").select("id", { count: "exact", head: true }),
    Promise.all(
      REPORT_STATUSES.map(async (status) => ({
        name: status,
        ...await db.from("reports").select("id", { count: "exact", head: true }).eq("status", status),
      })),
    ),
    Promise.all(
      PRIORITIES.map(async (priority) => ({
        name: priority,
        ...await db.from("reports").select("id", { count: "exact", head: true }).eq("priority", priority),
      })),
    ),
    db.from("categories").select("id,name").order("name"),
  ]);

  const errors = [
    totalResult.error?.message,
    ...statuses.map((result) => result.error?.message),
    ...priorities.map((result) => result.error?.message),
    categoriesResult.error?.message,
  ].filter((message): message is string => Boolean(message));

  if (errors.length || totalResult.count === null || categoriesResult.data === null) {
    return { ok: false, errors: errors.length ? errors : ["Metrics query returned incomplete results"] };
  }

  const categoryCounts = await Promise.all(
    categoriesResult.data.map(async (category) => ({
      name: category.name,
      ...await db.from("reports").select("id", { count: "exact", head: true }).eq("category_id", category.id),
    })),
  );
  const categoryErrors = categoryCounts
    .map((result) => result.error?.message)
    .filter((message): message is string => Boolean(message));

  if (categoryErrors.length || categoryCounts.some((result) => result.count === null)) {
    return {
      ok: false,
      errors: categoryErrors.length ? categoryErrors : ["Category metrics query returned incomplete results"],
    };
  }

  const categoryDistribution = categoryCounts.map(({ name, count }) => ({ name, count: count ?? 0 }));

  return {
    ok: true,
    data: buildAdminReportStatistics({
      total: totalResult.count,
      statusCounts: statuses.map(({ name, count }) => ({ name, count: count ?? 0 })),
      priorityCounts: priorities.map(({ name, count }) => ({ name, count: count ?? 0 })),
      categoryCounts: categoryDistribution,
    }),
  };
}
