import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, getApiErrorInfo } from "../../src/lib/api";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("API error responses", () => {
  it("extracts structured PostgREST errors and includes diagnostics in development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const error = {
      message: "Administrator required",
      code: "42501",
      details: "The active profile does not have an administrative role.",
      hint: "Check the profile role.",
    };

    expect(getApiErrorInfo(error)).toEqual(error);

    const response = apiError(error);
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
    });
  });

  it("redacts database diagnostics in production while retaining the mapped status", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const response = apiError({
      message: "Internal constraint detail",
      code: "22023",
      details: "Sensitive database diagnostic",
      hint: "Internal schema hint",
    });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "The submitted information could not be accepted.",
    });
  });

  it("continues to preserve native application error messages", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const response = apiError(new Error("Application validation failed"));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Application validation failed" });
  });
});
