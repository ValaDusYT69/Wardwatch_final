export const USER_ROLES = ["CITIZEN", "AUTHORITY", "ADMIN", "SUPER_ADMIN"] as const;
export type UserRole = (typeof USER_ROLES)[number];
export const REPORT_STATUSES = ["SUBMITTED", "UNDER_REVIEW", "REJECTED", "VERIFIED", "ASSIGNED", "ACCEPTED", "IN_PROGRESS", "RESOLUTION_SUBMITTED", "REVISION_REQUESTED", "RESOLVED", "REOPEN_REQUESTED", "REOPENED"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export const PRIORITIES = ["LOW", "NORMAL", "HIGH", "CRITICAL"] as const;
export type Priority = (typeof PRIORITIES)[number];
