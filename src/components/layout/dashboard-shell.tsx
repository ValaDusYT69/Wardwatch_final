"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  ChevronRight,
  ClipboardCheck,
  Crown,
  FileText,
  LayoutDashboard,
  LogOut,
  MapPin,
  ScrollText,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Suspense, useSyncExternalStore, type ReactNode } from "react";
import type { UserRole } from "@/types/workflow";

const subscribeToHydration = () => () => {};

const links: Record<UserRole, [string, string][]> = {
  CITIZEN: [
    ["Dashboard", "/citizen/dashboard"],
    ["My reports", "/citizen/reports"],
    ["Authority application", "/citizen/authority-application"],
    ["Notifications", "/citizen/notifications"],
    ["My profile", "/citizen/profile"],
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
    ["Operations", "/authority/dashboard"],
    ["Assigned tasks", "/authority/tasks"],
  ],
  SUPER_ADMIN: [
    ["Platform overview", "/super-admin/dashboard"],
    ["Admin appointments", "/super-admin/admins"],
    ["System activity", "/super-admin/activity"],
    ["Admin workspace", "/admin/dashboard"],
    ["Reports", "/admin/reports"],
    ["Authorities", "/admin/authorities"],
    ["Authority applications", "/admin/authority-applications"],
    ["Departments", "/admin/departments"],
    ["User management", "/admin/users"],
    ["Analytics", "/admin/analytics"],
    ["Audit logs", "/admin/audit-logs"],
  ],
};

const portalMeta: Record<UserRole, { title: string; caption: string; noticeHref: string; noticeLabel: string }> = {
  CITIZEN: {
    title: "Citizen portal",
    caption: "Your voice. A clearer path to action.",
    noticeHref: "/citizen/notifications",
    noticeLabel: "Open notifications",
  },
  AUTHORITY: {
    title: "Field operations",
    caption: "Assigned work, accountable outcomes.",
    noticeHref: "/authority/tasks",
    noticeLabel: "Open assigned tasks",
  },
  ADMIN: {
    title: "Coordination workspace",
    caption: "Review, assign, and move work forward.",
    noticeHref: "/admin/audit-logs",
    noticeLabel: "Open audit activity",
  },
  SUPER_ADMIN: {
    title: "Governance command",
    caption: "Platform oversight and trusted appointments.",
    noticeHref: "/super-admin/activity",
    noticeLabel: "Open system activity",
  },
};

const iconByLabel: Record<string, LucideIcon> = {
  Dashboard: LayoutDashboard,
  "Platform overview": LayoutDashboard,
  "Admin workspace": LayoutDashboard,
  Operations: LayoutDashboard,
  Reports: FileText,
  "My reports": FileText,
  Authorities: Users,
  "Authority application": ClipboardCheck,
  "Authority applications": ClipboardCheck,
  Departments: Building2,
  Users,
  "User management": Users,
  "Admin appointments": Crown,
  "Assigned tasks": MapPin,
  Notifications: Bell,
  "My profile": ShieldCheck,
  Analytics: BarChart3,
  "Audit logs": ScrollText,
  "System activity": Activity,
};

function isActivePath(pathname: string | undefined, href: string) {
  return pathname === href || pathname?.startsWith(`${href}/`);
}

function labelForPath(pathname: string | undefined, role: UserRole) {
  if (!pathname) return portalMeta[role].title;
  return links[role].find(([, href]) => isActivePath(pathname, href))?.[0] ?? portalMeta[role].title;
}

export function DashboardShell({ role, children }: { role: UserRole; children: ReactNode }) {
  const pathname = usePathname();
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const visiblePath = hydrated ? pathname : undefined;
  const meta = portalMeta[role];
  const portal = role.toLowerCase().replace("_", "-");
  const IdentityIcon = role === "SUPER_ADMIN" ? Crown : role === "AUTHORITY" ? MapPin : role === "ADMIN" ? ShieldCheck : Users;

  return (
    <div className="portal-shell lg:grid lg:grid-cols-[270px_minmax(0,1fr)]" data-portal={portal}>
      <aside className="portal-sidebar hidden flex-col px-4 py-5 text-white lg:flex">
        <Link href="/" className="portal-brand flex items-center gap-3 px-2">
          <span className="portal-brand-mark grid size-10 place-items-center rounded-[14px]">
            <ShieldCheck className="size-5" aria-hidden="true" />
          </span>
          <span className="text-[1.05rem] font-extrabold tracking-[-0.04em]">WardWatch</span>
        </Link>

        <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.045] p-3.5">
          <span className="portal-role-chip inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em]">
            <IdentityIcon className="size-3" aria-hidden="true" />
            {meta.title}
          </span>
          <p className="mt-3 text-xs leading-5 text-slate-400">{meta.caption}</p>
        </div>

        <p className="mt-7 px-3 text-[10px] font-extrabold uppercase tracking-[0.2em] text-slate-500">Workspace</p>
        <Suspense fallback={<SidebarLinks role={role} />}>
          <ActiveSidebarLinks role={role} />
        </Suspense>

        <div className="mt-auto">
          <div className="mb-4 rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.07] to-transparent p-3.5">
            <p className="text-xs font-bold text-slate-200">A better city, together</p>
            <p className="mt-1 text-[11px] leading-5 text-slate-400">Clear reports. Responsible teams. Visible progress.</p>
          </div>
          <form action="/api/auth/logout" method="POST">
            <button className="flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-white/10 px-3.5 py-2.5 text-sm font-semibold text-slate-300 hover:border-white/20 hover:bg-white/[0.06] hover:text-white">
              <LogOut className="size-4" aria-hidden="true" />
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <section className="min-w-0">
        <header className="portal-topbar sticky top-0 z-30 flex items-center justify-between border-b px-4 sm:px-7 lg:px-9">
          <div className="flex min-w-0 items-center gap-3">
            <span className="portal-brand-mark hidden size-10 shrink-0 place-items-center rounded-[14px] sm:grid lg:hidden">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400">{meta.title}</p>
              <p className="truncate text-sm font-bold text-slate-900 sm:text-[15px]">{labelForPath(visiblePath, role)}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-right sm:block">
              <span className="block text-xs font-semibold text-slate-700">WardWatch</span>
              <span className="block text-[10px] text-slate-400">{meta.caption}</span>
            </span>
            <Link
              href={meta.noticeHref}
              className="grid size-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm hover:border-slate-300 hover:text-slate-950"
              aria-label={meta.noticeLabel}
              title={meta.noticeLabel}
            >
              {role === "CITIZEN" ? <Bell className="size-4" aria-hidden="true" /> : <Activity className="size-4" aria-hidden="true" />}
            </Link>
          </div>
        </header>

        <nav className="portal-mobile-nav flex gap-1.5 overflow-x-auto border-b px-3 py-2.5 lg:hidden" aria-label="Mobile workspace navigation">
          {links[role].map(([label, href]) => {
            const active = isActivePath(visiblePath, href);
            return (
              <Link
                className={`portal-mobile-link flex min-h-9 shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold ${active ? "is-active" : "hover:bg-slate-100"}`}
                href={href}
                key={href}
                aria-current={active ? "page" : undefined}
              >
                {(() => {
                  const Icon = iconByLabel[label] ?? LayoutDashboard;
                  return <Icon className="size-3.5" aria-hidden="true" />;
                })()}
                {label}
              </Link>
            );
          })}
        </nav>

        {children}
      </section>
    </div>
  );
}

function ActiveSidebarLinks({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  return <SidebarLinks role={role} pathname={hydrated ? pathname : undefined} />;
}

function SidebarLinks({ role, pathname }: { role: UserRole; pathname?: string }) {
  return (
    <nav className="mt-2 grid gap-1" aria-label="Workspace navigation">
      {links[role].map(([label, href]) => {
        const active = isActivePath(pathname, href);
        const Icon = iconByLabel[label] ?? LayoutDashboard;
        return (
          <Link
            className={`portal-sidebar-link flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold ${active ? "is-active" : ""}`}
            href={href}
            key={href}
            aria-current={active ? "page" : undefined}
          >
            <Icon className="portal-nav-icon size-4 shrink-0 text-slate-500" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">{label}</span>
            {active && <ChevronRight className="size-3.5 shrink-0 opacity-65" aria-hidden="true" />}
          </Link>
        );
      })}
    </nav>
  );
}
