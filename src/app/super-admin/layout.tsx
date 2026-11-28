import { Suspense } from "react";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { AdminPageLoading } from "@/components/admin/admin-page-loading";
import { requireRole } from "@/lib/auth/require-role";

export default function SuperAdminLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<AdminPageLoading />}><SuperAdminLayoutContent>{children}</SuperAdminLayoutContent></Suspense>;
}

async function SuperAdminLayoutContent({ children }: { children: ReactNode }) {
  await connection();
  const profile = await requireRole("SUPER_ADMIN");
  return <DashboardShell role={profile.role}>{children}</DashboardShell>;
}
