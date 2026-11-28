import type { UserRole } from "../../types/workflow";

const rolePrefixes: Record<UserRole, string> = {
  CITIZEN: "/citizen",
  ADMIN: "/admin",
  AUTHORITY: "/authority",
  SUPER_ADMIN: "/super-admin",
};

export function canAccessPath(role: UserRole, pathname: string): boolean {
  const prefixes = role === "SUPER_ADMIN"
    ? [rolePrefixes.SUPER_ADMIN, rolePrefixes.ADMIN]
    : [rolePrefixes[role]];
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function hasRequiredRole(role: UserRole, allowedRoles: readonly UserRole[]): boolean {
  return allowedRoles.includes(role) || (role === "SUPER_ADMIN" && allowedRoles.includes("ADMIN"));
}

export function isAdministrativeRole(role: UserRole): boolean {
  return hasRequiredRole(role, ["ADMIN"]);
}
