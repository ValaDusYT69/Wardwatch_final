export const LOGIN_ERROR_MESSAGES = {
  invalid_input: "Enter a valid email address and password.",
  invalid_credentials: "The email or password is incorrect.",
  email_not_confirmed: "Confirm your email address before signing in.",
  network_error: "We couldn't reach the authentication service. Check your connection and try again.",
  configuration_error: "Authentication is not configured correctly. Please contact support.",
  session_cookie_failure: "We couldn't save your sign-in session. Please try again.",
  profile_missing: "Your account profile is missing. Please contact support.",
  profile_inactive: "This account is inactive. Please contact support.",
  profile_lookup_failed: "We couldn't load your account profile. Please try again or contact support.",
  profile_permission_denied: "We couldn't access your account profile. Please contact support.",
  unsupported_role: "This account has an unsupported role. Please contact support.",
  google_disabled: "Google sign-in is not enabled for this project. Use email and password instead.",
  oauth_cancelled: "Google sign-in was cancelled.",
  oauth_failed: "Google sign-in could not be completed. Please try again.",
  missing_oauth_code: "Google sign-in did not return an authorization code. Please try again.",
  logout_failed: "Sign out could not be completed. Please try again.",
  unexpected: "We couldn't complete sign-in. Please try again.",
} as const;

export type LoginErrorCode = keyof typeof LOGIN_ERROR_MESSAGES;

const knownCodes = new Set<string>(Object.keys(LOGIN_ERROR_MESSAGES));

function getErrorField(error: unknown, field: "code" | "message" | "name" | "status"): string {
  if (typeof error !== "object" || error === null || !(field in error)) return "";
  const value = (error as Record<string, unknown>)[field];
  return typeof value === "string" || typeof value === "number" ? String(value).toLowerCase() : "";
}

export function getLoginErrorCode(error: unknown): LoginErrorCode {
  if (typeof error === "string" && knownCodes.has(error)) return error as LoginErrorCode;

  const code = getErrorField(error, "code");
  const message = getErrorField(error, "message");
  const name = getErrorField(error, "name");

  if (code === "invalid_credentials" || /invalid login credentials|invalid credentials/.test(message)) {
    return "invalid_credentials";
  }
  if (code === "email_not_confirmed" || /email not confirmed|email not verified/.test(message)) {
    return "email_not_confirmed";
  }
  if (code === "provider_disabled" || /provider is not enabled|provider.*disabled/.test(message)) {
    return "google_disabled";
  }
  if (code === "42501" || /permission denied/.test(message)) return "profile_permission_denied";
  if (/session cookie write failed/.test(message)) return "session_cookie_failure";
  if (name === "authretryablefetcherror" || name === "typeerror" || /failed to fetch|network|timed out/.test(message)) {
    return "network_error";
  }
  if (/supabase public environment variables are not configured/.test(message)) return "configuration_error";
  if (knownCodes.has(code)) return code as LoginErrorCode;
  return "unexpected";
}

export function getLoginErrorMessage(error: unknown): string {
  return LOGIN_ERROR_MESSAGES[getLoginErrorCode(error)];
}

export function getRoleRedirect(role: unknown): string | null {
  switch (role) {
    case "SUPER_ADMIN": return "/super-admin/dashboard";
    case "ADMIN": return "/admin/dashboard";
    case "AUTHORITY": return "/authority/dashboard";
    case "CITIZEN": return "/citizen/dashboard";
    default: return null;
  }
}

export function getAuthDiagnostic(error: unknown) {
  if (typeof error !== "object" || error === null) {
    return { name: error instanceof Error ? error.name : "UnknownError" };
  }

  const details = error as Record<string, unknown>;
  const message = typeof details.message === "string"
    ? details.message
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
      .replace(/\bBearer\s+\S+/gi, "Bearer [redacted]")
      .replace(/\b(password|pass|token|secret|apikey|api_key)\b\s*[:=]\s*\S+/gi, "$1=[redacted]")
      .replace(/([?&](?:code|token|access_token|refresh_token|password|apikey)=)[^&\s]+/gi, "$1[redacted]")
    : undefined;
  return {
    name: typeof details.name === "string" ? details.name : "SupabaseError",
    code: typeof details.code === "string" ? details.code : undefined,
    status: typeof details.status === "number" ? details.status : undefined,
    message,
  };
}
