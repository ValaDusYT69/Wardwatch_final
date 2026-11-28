const applicationSchemaObjects = [
  "authority_applications",
  "authority_application_history",
  "approved_department_id",
  "submit_authority_application",
  "resubmit_authority_application",
  "review_authority_application",
];

export function isAuthorityApplicationSchemaMissing(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error) || !("message" in error)) {
    return false;
  }
  const code = error.code;
  const message = error.message;
  if (typeof code !== "string" || typeof message !== "string") return false;
  if (!["42P01", "42703", "PGRST202", "PGRST204", "PGRST205"].includes(code)) return false;
  return applicationSchemaObjects.some((objectName) => message.includes(objectName));
}

export function authorityApplicationSchemaUnavailable() {
  return Response.json({
    error: "Authority application database setup is incomplete. Apply the pending Authority application migrations, then retry.",
  }, { status: 503 });
}
