import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="site-header sticky top-0 z-40 border-b border-slate-200/70">
      <nav className="mx-auto flex min-h-[4.5rem] max-w-[88rem] items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 font-extrabold tracking-[-0.04em] text-slate-950">
          <span className="site-brand-mark grid size-10 place-items-center rounded-[14px] text-white">
            <ShieldCheck className="size-5" aria-hidden="true" />
          </span>
          <span className="text-[1.05rem]">WardWatch</span>
        </Link>
        <div className="hidden items-center gap-1 rounded-full border border-slate-200/80 bg-white/75 p-1 text-[13px] font-semibold text-slate-600 md:flex">
          <Link className="site-nav-link" href="/">Home</Link>
          <Link className="site-nav-link" href="/about">Our approach</Link>
          <Link className="site-nav-link" href="/#how-it-works">How it works</Link>
          <Link className="site-nav-link" href="/#categories">Reportable issues</Link>
        </div>
        <div className="flex items-center gap-2">
          <Link className="hidden rounded-xl px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100 sm:block" href="/login">
            Sign in
          </Link>
          <Link className="primary-button min-h-10 px-4 py-2 text-xs sm:text-sm" href="/register">
            <span className="hidden sm:inline">Report an issue</span>
            <span className="sm:hidden">Get started</span>
          </Link>
        </div>
      </nav>
    </header>
  );
}
