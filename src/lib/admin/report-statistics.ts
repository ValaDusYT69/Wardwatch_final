import { PRIORITIES, REPORT_STATUSES } from "../../types/workflow";

type ReportDistribution = { name: string; count: number };

export function buildAdminReportStatistics(input: {
  total: number;
  statusCounts: ReportDistribution[];
  priorityCounts: ReportDistribution[];
  categoryCounts: ReportDistribution[];
}) {
  const statuses = new Map(input.statusCounts.map(({ name, count }) => [name, count]));
  const statusCounts = REPORT_STATUSES.map((status) => ({
    name: status,
    count: statuses.get(status) ?? 0,
  }));
  const priorities = new Map(input.priorityCounts.map(({ name, count }) => [name, count]));
  const priorityCounts = PRIORITIES.map((priority) => ({
    name: priority,
    count: priorities.get(priority) ?? 0,
  }));
  return {
    total: input.total,
    statusCounts,
    priorityCounts,
    categoryCounts: input.categoryCounts,
    summary: [
      {
        label: "Pending verification",
        value: (statuses.get("SUBMITTED") ?? 0) + (statuses.get("UNDER_REVIEW") ?? 0),
        detail: "Awaiting an Admin decision",
      },
      { label: "Verified", value: statuses.get("VERIFIED") ?? 0, detail: "Ready for assignment" },
      { label: "Assigned", value: statuses.get("ASSIGNED") ?? 0, detail: "Awaiting Authority acceptance" },
      { label: "Accepted", value: statuses.get("ACCEPTED") ?? 0, detail: "Awaiting work to begin" },
      { label: "In progress", value: statuses.get("IN_PROGRESS") ?? 0, detail: "Authority work is underway" },
      {
        label: "Resolution submitted",
        value: statuses.get("RESOLUTION_SUBMITTED") ?? 0,
        detail: "Awaiting Admin resolution review",
      },
      {
        label: "Revision requested",
        value: statuses.get("REVISION_REQUESTED") ?? 0,
        detail: "Needs additional Authority work",
      },
      { label: "Resolved", value: statuses.get("RESOLVED") ?? 0, detail: "Resolution approved by Admin" },
    ],
  };
}
