import Link from "next/link";
import { ArrowRight, ClipboardCheck, HeartHandshake, MapPin, ShieldCheck, Wrench } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";

const principles = [
  {
    icon: HeartHandshake,
    title: "Built around people",
    copy: "Citizens can describe what needs attention and stay connected to the report they created.",
  },
  {
    icon: ClipboardCheck,
    title: "A clear chain of responsibility",
    copy: "Administrative review and department assignment make the next step visible to the people doing the work.",
  },
  {
    icon: ShieldCheck,
    title: "Progress with accountability",
    copy: "Status history, evidence, and review keep important decisions attached to the report.",
  },
] as const;

export default function About() {
  return (
    <>
      <SiteHeader />
      <main className="home-page">
        <section className="home-hero">
          <div className="mx-auto grid max-w-[88rem] gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[1fr_.7fr] lg:items-end">
            <div className="max-w-3xl">
              <p className="home-kicker text-xs font-extrabold uppercase tracking-[0.2em]">Why WardWatch exists</p>
              <h1 className="mt-5 text-balance text-4xl font-bold leading-[1.05] tracking-[-0.06em] text-white sm:text-6xl">A city becomes better when someone listens.</h1>
              <p className="home-copy mt-6 max-w-2xl text-base leading-7 sm:text-lg sm:leading-8">
                WardWatch gives communities and civic teams a shared, accountable way to move neighborhood concerns toward resolution.
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/[0.06] p-5 backdrop-blur sm:p-6">
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-[14px] bg-teal-200/15 text-teal-200"><MapPin className="size-5" /></span>
                <div><p className="text-sm font-bold text-white">One report. A visible journey.</p><p className="mt-1 text-xs text-slate-300">From a specific place to a reviewed outcome.</p></div>
              </div>
              <div className="mt-5 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.1em] text-teal-100">
                <span>Notice</span><span className="h-px flex-1 bg-white/20" /><span>Review</span><span className="h-px flex-1 bg-white/20" /><span>Resolve</span>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[88rem] px-5 py-14 sm:px-8 sm:py-20">
          <div className="grid gap-10 lg:grid-cols-[.8fr_1.2fr]">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#16848a]">The idea</p>
              <h2 className="mt-3 text-3xl font-bold tracking-[-0.05em] text-slate-950">Make the work legible to everyone it affects.</h2>
            </div>
            <p className="max-w-3xl text-base leading-8 text-slate-600">
              A pothole, a dark street, or a blocked drain is more than a pin on a map. It changes how people move through their day. WardWatch helps turn that moment of noticing into a structured report, a responsible assignment, documented work, and a resolution that can be reviewed.
            </p>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {principles.map(({ icon: Icon, title, copy }, index) => (
              <article className="surface rounded-2xl p-6 sm:p-7" key={title}>
                <span className={`grid size-12 place-items-center rounded-2xl ${index === 0 ? "bg-[#e3f3ef] text-[#177e78]" : index === 1 ? "bg-[#e9effb] text-[#3c72ca]" : "bg-[#f0ecff] text-[#7b62c4]"}`}>
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-lg font-bold text-slate-950">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{copy}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="border-y border-slate-200/70 bg-[#eef4f3]">
          <div className="mx-auto grid max-w-[88rem] gap-8 px-5 py-14 sm:px-8 sm:py-16 md:grid-cols-[auto_1fr_auto] md:items-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-white text-[#287b68] shadow-sm"><Wrench className="size-6" aria-hidden="true" /></span>
            <div><p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#16848a]">For neighbors and civic teams</p><h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Better shared spaces are a team effort.</h2></div>
            <Link className="primary-button" href="/register">Join WardWatch <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </div>
        </section>
      </main>
      <footer className="border-t border-slate-200/70 bg-white">
        <div className="mx-auto flex max-w-[88rem] flex-wrap items-center justify-between gap-4 px-5 py-7 text-sm sm:px-8">
          <Link href="/" className="font-extrabold tracking-[-0.03em] text-slate-900">WardWatch</Link>
          <p className="text-slate-500">A clearer path from community voice to civic action.</p>
          <Link href="/login" className="font-semibold text-slate-600 hover:text-slate-950">Sign in</Link>
        </div>
      </footer>
    </>
  );
}
