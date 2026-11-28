import { describe, expect, it } from "vitest";
import { isAuthorityApplicationSchemaMissing } from "../../src/lib/authority-applications/errors";

describe("Authority application schema diagnostics", () => {
  it("recognizes missing application tables, columns, and RPCs", () => {
    expect(isAuthorityApplicationSchemaMissing({
      code: "42P01",
      message: 'relation "public.authority_applications" does not exist',
    })).toBe(true);
    expect(isAuthorityApplicationSchemaMissing({
      code: "PGRST204",
      message: "Could not find approved_department_id on authority_applications",
    })).toBe(true);
    expect(isAuthorityApplicationSchemaMissing({
      code: "PGRST202",
      message: "Could not find review_authority_application",
    })).toBe(true);
  });

  it("does not turn unrelated database or authorization failures into migration messages", () => {
    expect(isAuthorityApplicationSchemaMissing({
      code: "42501",
      message: "permission denied for table authority_applications",
    })).toBe(false);
    expect(isAuthorityApplicationSchemaMissing({
      code: "42P01",
      message: 'relation "public.reports" does not exist',
    })).toBe(false);
    expect(isAuthorityApplicationSchemaMissing("missing table")).toBe(false);
  });
});
