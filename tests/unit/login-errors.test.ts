import { describe, expect, it } from "vitest";
import {
  getAuthDiagnostic,
  getLoginErrorCode,
  getLoginErrorMessage,
  getRoleRedirect,
} from "../../src/lib/auth/login-errors";
import { isAuthProfileActive, isMissingActiveColumn } from "../../src/lib/auth/load-auth-profile";

describe("authentication error handling", () => {
  it("maps Supabase Auth errors to safe, specific messages", () => {
    expect(getLoginErrorMessage({ code: "invalid_credentials", message: "Invalid login credentials" }))
      .toBe("The email or password is incorrect.");
    expect(getLoginErrorMessage({ code: "email_not_confirmed" }))
      .toBe("Confirm your email address before signing in.");
  });

  it("preserves useful profile-query errors returned as plain objects", () => {
    expect(getLoginErrorCode({ code: "42501", message: "permission denied for table profiles" }))
      .toBe("profile_permission_denied");
    expect(getLoginErrorMessage("profile_missing"))
      .toBe("Your account profile is missing. Please contact support.");
  });

  it("distinguishes network and configuration failures", () => {
    expect(getLoginErrorCode(Object.assign(new TypeError("fetch failed"), { name: "TypeError" })))
      .toBe("network_error");
    expect(getLoginErrorCode(new Error("Supabase public environment variables are not configured.")))
      .toBe("configuration_error");
  });

  it("resolves only supported roles to workspace routes", () => {
    expect(getRoleRedirect("CITIZEN")).toBe("/citizen/dashboard");
    expect(getRoleRedirect("SUPER_ADMIN")).toBe("/super-admin/dashboard");
    expect(getRoleRedirect("UNKNOWN")).toBeNull();
  });

  it("redacts credentials from server diagnostic messages", () => {
    const diagnostic = getAuthDiagnostic({
      message: "Failed for citizen@example.com Bearer sample-token password=sample-password",
    });
    expect(diagnostic.message).not.toContain("citizen@example.com");
    expect(diagnostic.message).not.toContain("sample-token");
    expect(diagnostic.message).not.toContain("sample-password");
  });

  it("uses the compatibility path only for a missing profiles.is_active column", () => {
    expect(isMissingActiveColumn({
      code: "42703",
      message: "column profiles.is_active does not exist",
    })).toBe(true);
    expect(isMissingActiveColumn({
      code: "42501",
      message: "permission denied for table profiles",
    })).toBe(false);
    expect(isMissingActiveColumn({
      code: "42703",
      message: "column profiles.role does not exist",
    })).toBe(false);
  });

  it("treats a legacy profile without is_active as active but rejects explicit inactivity", () => {
    expect(isAuthProfileActive({ role: "CITIZEN" })).toBe(true);
    expect(isAuthProfileActive({ role: "CITIZEN", is_active: true })).toBe(true);
    expect(isAuthProfileActive({ role: "CITIZEN", is_active: false })).toBe(false);
  });
});
