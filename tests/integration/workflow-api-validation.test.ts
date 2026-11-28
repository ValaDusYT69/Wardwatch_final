import { describe, expect, it } from "vitest";
import { POST as assignReport } from "../../src/app/api/reports/[reportId]/assign/route";
import { POST as approveReopening } from "../../src/app/api/reports/[reportId]/approve-reopening/route";
import { POST as rejectReopening } from "../../src/app/api/reports/[reportId]/reject-reopening/route";
import { POST as requestReopening } from "../../src/app/api/reports/[reportId]/reopen/route";
import { POST as submitResolution } from "../../src/app/api/resolutions/route";
import { POST as requestRevision } from "../../src/app/api/resolutions/[resolutionId]/revision/route";

const params = Promise.resolve({ reportId: "00000000-0000-4000-8000-000000000001" });

function invalidRequest() {
  return new Request("http://localhost/api/workflow", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
}

describe("workflow API request validation", () => {
  it("returns structured 400 responses for invalid report action payloads", async () => {
    const responses = await Promise.all([
      assignReport(invalidRequest(), { params }),
      approveReopening(invalidRequest(), { params }),
      rejectReopening(invalidRequest(), { params }),
      requestReopening(invalidRequest(), { params }),
      requestRevision(invalidRequest(), {
        params: Promise.resolve({ resolutionId: "00000000-0000-4000-8000-000000000002" }),
      }),
    ]);

    for (const response of responses) {
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ error: "Invalid request" });
    }
  });

  it("returns a structured 400 response for an invalid resolution payload", async () => {
    const response = await submitResolution(invalidRequest());

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: "Invalid request" });
  });

  it("returns a 400 response for malformed JSON", async () => {
    const request = new Request("http://localhost/api/workflow", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{",
    });
    const response = await assignReport(request, { params });

    expect(response.status).toBe(400);
  });
});
