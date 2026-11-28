"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChevronRight, LogOut, ShieldCheck } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import type { UserRole } from "@/types/workflow";

const links: Record<UserRole, [string, string][]> = {
  CITIZEN: [
    ["Dashboard", "/citizen/dashboard"],
    ["Reports", "/citizen/reports"],
    ["Authority application", "/citizen/authority-application"],
    ["Notifications", "/citizen/notifications"],
    ["Profile", "/citizen/profile"],
  ],
  ADMIN: [
    ["Dashboard", "/admin/dashboard"],
    ["Reports", "/admin/reports"],
    ["Authorities", "/admin/authorities"],
    ["Authority applications", "/admin/authority-applications"],
    ["Departments", "/admin/departments"],
    ["Users", "/admin/users"],
    ["Analytics", "/admin/analytics"],
    ["Audit logs", "/admin/audit-logs"],
  ],
  AUTHORITY: [
    ["Dashboard", "/authority/dashboard"],
    ["Tasks", "/authority/tasks"],
  ],
  SUPER_ADMIN: [
    ["Platform dashboard", "/super-admin/dashboard"],
    ["Admin appointments", "/super-admin/admins"],
    ["System activity", "/super-admin/activity"],
    ["Admin workspace", "/admin/dashboard"],
    ["Reports", "/admin/reports"],
    ["Authorities", "/admin/authorities"],
    ["Authority applications", "/admin/authority-applications"],
    ["Departments", "/admin/departments"],
    ["Analytics", "/admin/analytics"],
    ["Audit logs", "/admin/audit-logs"],
  ],
};

export function DashboardShell({ role, children }: { role: UserRole; children: ReactNode }) {
  const title = role.replace("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="hidden min-h-screen flex-col bg-slate-950 px-4 py-5 text-white lg:flex">
        <Link href="/" className="flex items-center gap-2.5 px-2 text-lg font-bold">
          <span className="grid size-9 place-items-center rounded-xl bg-indigo-500">
            <ShieldCheck className="size-5" aria-hidden="true" />
          </span>
          WardWatch
        </Link>
        <p className="mt-8 px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Workspace</p>
        <Suspense fallback={<SidebarLinks role={role} />}>
          <ActiveSidebarLinks role={role} />
        </Suspense>
        <form action="/api/auth/logout" method="POST" className="mt-auto">
          <button className="flex w-full items-center gap-2 rounded-xl border border-slate-700 px-3 py-2.5 text-sm font-semibold text-slate-300 hover:border-slate-600 hover:bg-white/5 hover:text-white">
            <LogOut className="size-4" aria-hidden="true" />
            Sign out
          </button>
        </form>
      </aside>
      <section className="min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-5 backdrop-blur sm:px-8">
          <div>
            <p className="text-xs font-semibold text-slate-400">{title} workspace</p>
            <p className="text-sm font-bold text-slate-900">WardWatch operations</p>
          </div>
          <Link href={role === "CITIZEN" ? "/citizen/notifications" : "/"} className="relative grid size-10 place-items-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50" aria-label="Notifications">
            <Bell className="size-4.5" aria-hidden="true" />
          </Link>
        </header>
        <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 lg:hidden" aria-label="Mobile workspace navigation">
          {links[role].map(([label, href]) => (
            <Link className="whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-950" href={href} key={href}>
              {label}
            </Link>
          ))}
        </nav>
        {children}
      </section>
    </div>
  );
}

function ActiveSidebarLinks({ role }: { role: UserRole }) {
  const pathname = usePathname();
  return <SidebarLinks role={role} pathname={pathname} />;
}

function SidebarLinks({ role, pathname }: { role: UserRole; pathname?: string }) {
  return (
    <nav className="mt-2 grid gap-1">
      {links[role].map(([label, href]) => {
        const active = pathname === href || pathname?.startsWith(`${href}/`);
        return (
          <Link
            className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold ${active ? "bg-indigo-500 text-white shadow-sm" : "text-slate-300 hover:bg-white/8 hover:text-white"}`}
            href={href}
            key={href}
          >
            {label}
            <ChevronRight className="size-4 text-slate-600" aria-hidden="true" />
          </Link>
        );
      })}
    </nav>
  );
}
