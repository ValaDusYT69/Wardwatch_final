import { redirect } from "next/navigation";
import type { UserRole } from "@/types/workflow";
import { hasRequiredRole } from "@/lib/permissions";
import { requireUser } from "./require-user";
export async function requireRole(...roles: UserRole[]) {
  const profile = await requireUser();
  if (!hasRequiredRole(profile.role, roles)) redirect("/unauthorized");
  return profile;
}
