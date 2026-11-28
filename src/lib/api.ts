import { NextResponse } from "next/server";
import { ZodError } from "zod";

export type ApiErrorInfo = {
  message: string;
  code?: string;
  details?: string;
  hint?: string;
};

function readStringField(error: unknown, key: string): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(error, key);
  const value = descriptor?.value;
  if (typeof value !== "string") return undefined;
  return value.trim() || undefined;
}

export function getApiErrorInfo(error: unknown): ApiErrorInfo {
  return {
    message: error instanceof Error ? error.message : readStringField(error, "message") ?? "Unexpected error",
    code: readStringField(error, "code"),
    details: readStringField(error, "details"),
    hint: readStringField(error, "hint"),
  };
}

function statusFromDatabaseCode(code: string): number {
  if (code === "42501") return 403;
  if (code === "P0002" || code === "PGRST116") return 404;
  if (code === "PGRST301" || code === "PGRST302" || code.startsWith("28")) return 401;
  if (code === "23502" || code === "23514" || code === "22023" || code === "22P02" || code.startsWith("22")) return 400;
  if (code === "23505" || code === "23503" || code.startsWith("23") || code.startsWith("40")) return 409;
  if (code.startsWith("08") || code.startsWith("53") || code.startsWith("57")) return 503;
  return 500;
}

function safeDatabaseMessage(code?: string): string {
  switch (code) {
    case "42501":
      return "You are not authorized to perform this action.";
    case "P0002":
    case "PGRST116":
      return "The requested record could not be found.";
    case "23505":
      return "A record with these details already exists.";
    case "23503":
      return "This action conflicts with a related record.";
    case "23502":
    case "23514":
    case "22023":
    case "22P02":
      return "The submitted information could not be accepted.";
    default:
      return "The request could not be completed.";
  }
}

function legacyMessageStatus(message: string): number {
  if (/not found/i.test(message)) return 404;
  if (/required|not authorized|permission/i.test(message)) return 403;
  return 400;
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status });
}

export function apiError(error: unknown) {
  if (error instanceof ZodError) {
    return NextResponse.json({ error: "Invalid request", details: error.flatten() }, { status: 400 });
  }

  const info = getApiErrorInfo(error);
  const hasDatabaseMetadata = Boolean(info.code || info.details || info.hint);
  const isDevelopment = process.env.NODE_ENV === "development";
  const message = hasDatabaseMetadata && !isDevelopment
    ? safeDatabaseMessage(info.code)
    : info.message;
  const status = info.code
    ? statusFromDatabaseCode(info.code)
    : legacyMessageStatus(info.message);

  return NextResponse.json(
    {
      error: message,
      ...(isDevelopment && info.code ? { code: info.code } : {}),
      ...(isDevelopment && info.details ? { details: info.details } : {}),
      ...(isDevelopment && info.hint ? { hint: info.hint } : {}),
    },
    { status },
  );
}
