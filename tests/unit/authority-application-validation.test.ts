import { describe, expect, it } from "vitest";
import {
  authorityApplicationInputSchema,
  authorityApplicationReviewSchema,
} from "../../src/lib/authority-applications/validation";

const validApplication = {
  organizationName: "City Public Works",
  designation: "Field coordinator",
  officialEmail: "coordinator@example.gov",
  contactPhone: "+8801712345678",
  departmentId: "e35b1b8c-5f75-4414-95a8-457d9f797acd",
  wardId: "d3d9b469-b112-4cbd-9b04-7af71b283193",
  jurisdictionDescription: "Responsible for the selected municipal ward.",
  justification: "I coordinate local services and can support issue resolution.",
};

describe("Authority application validation", () => {
  it("accepts required applicant details and valid IDs", () => {
    expect(authorityApplicationInputSchema.parse(validApplication)).toEqual(validApplication);
  });

  it("requires a final department for approval", () => {
    expect(authorityApplicationReviewSchema.safeParse({
      decision: "APPROVED",
      reviewNotes: "",
    }).success).toBe(false);
    expect(authorityApplicationReviewSchema.safeParse({
      decision: "APPROVED",
      finalDepartmentId: validApplication.departmentId,
    }).success).toBe(true);
  });

  it("requires meaningful remarks for rejection and information requests", () => {
    expect(authorityApplicationReviewSchema.safeParse({
      decision: "REJECTED",
      reviewNotes: "No",
    }).success).toBe(false);
    expect(authorityApplicationReviewSchema.safeParse({
      decision: "NEEDS_INFORMATION",
      reviewNotes: "Please attach an official jurisdiction assignment letter.",
    }).success).toBe(true);
  });
});
