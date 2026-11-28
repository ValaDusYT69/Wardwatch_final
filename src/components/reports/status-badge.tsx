const statusClass: Record<string, string> = {
  SUBMITTED: "status-submitted",
  UNDER_REVIEW: "status-review",
  VERIFIED: "status-verified",
  ASSIGNED: "status-assigned",
  ACCEPTED: "status-assigned",
  IN_PROGRESS: "status-progress",
  RESOLUTION_SUBMITTED: "status-resolution",
  REVISION_REQUESTED: "status-review",
  REOPEN_REQUESTED: "status-review",
  REOPENED: "status-progress",
  RESOLVED: "status-resolved",
  REJECTED: "status-rejected",
};

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toUpperCase();
  const label = normalized.replaceAll("_", " ");

  return (
    <span className={`status-badge ${statusClass[normalized] ?? "status-neutral"}`} aria-label={`Status: ${label}`}>
      {label}
    </span>
  );
}
