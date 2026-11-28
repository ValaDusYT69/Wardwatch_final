import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Camera,
  Check,
  ClipboardCheck,
  HeartHandshake,
  MapPin,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";

const categories = [
  ["Roads and sidewalks", "A pothole, broken pavement, or a route that needs care.", Wrench],
  ["Waste and cleanliness", "A missed collection or dumping that affects shared spaces.", Camera],
  ["Public lighting", "A streetlight outage that makes a familiar walk feel less safe.", ShieldCheck],
  ["Drainage and flooding", "Blocked drains and water where it should not be.", MapPin],
] as const;

const journey = [
  {
    number: "01",
    title: "A neighbor notices",
    copy: "A location, clear description, and useful evidence give the issue a place to begin.",
    icon: MapPin,
  },
  {
    number: "02",
    title: "The right team reviews",
    copy: "Administrative review routes verified work to the department responsible.",
    icon: ClipboardCheck,
  },
  {
    number: "03",
    title: "People do the work",
    copy: "Assigned authorities document progress and share resolution evidence.",
    icon: Building2,
  },
  {
    number: "04",
    title: "Progress stays visible",
    copy: "The report owner can follow updates and see when a resolution is reviewed.",
    icon: Check,
  },
] as const;

function CityArtwork() {
  const windows = Array.from({ length: 10 }, (_, index) => <span className="city-window" key={index} />);

  return (
    <div className="city-art" role="img" aria-label="Illustration of a neighborhood with mapped civic report locations">
      <div className="city-grid" />
      <div className="city-road" />
      <div className="city-building city-building--one" aria-hidden="true">{windows.slice(0, 4)}</div>
      <div className="city-building city-building--two" aria-hidden="true">{windows.slice(4, 7)}</div>
      <div className="city-building city-building--three" aria-hidden="true">{windows.slice(7, 10)}</div>
      <span className="city-map-pin city-map-pin--one" aria-hidden="true"><MapPin className="size-4" /></span>
      <span className="city-map-pin city-map-pin--two" aria-hidden="true"><MapPin className="size-3.5" /></span>
      <span className="city-caption">Illustrative neighborhood map</span>
      <div className="absolute left-4 top-4 z-[3] inline-flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/25 px-3 py-1.5 text-[11px] font-semibold text-slate-100 backdrop-blur">
        <Sparkles className="size-3.5 text-teal-200" aria-hidden="true" />
        Community starts here
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="home-page">
        <section className="home-hero">
          <div className="relative mx-auto grid max-w-[88rem] items-center gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1fr_.92fr] lg:gap-16 lg:py-24">
            <div className="relative z-10 max-w-3xl">
              <p className="home-kicker inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.2em]">
                <span className="size-1.5 rounded-full bg-teal-200" />
                Civic care, made visible
              </p>
              <h1 className="home-title mt-6 text-balance">
                Report local issues. <em>See change take shape.</em>
              </h1>
              <p className="home-copy mt-7 max-w-xl text-base leading-7 sm:text-lg sm:leading-8">
                A city becomes better when someone listens. WardWatch connects the people who notice with the teams who can act.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link className="primary-button min-h-12 bg-[#b7e5df] px-5 text-[#102b3b] hover:bg-[#d2f0eb]" href="/register">
                  Report an issue <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link className="secondary-button min-h-12 border-white/20 bg-white/[0.07] px-5 text-white hover:bg-white/[0.12]" href="/about">
                  Discover WardWatch
                </Link>
              </div>
              <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-xs font-semibold text-slate-300">
                <span className="inline-flex items-center gap-2"><ShieldCheck className="size-4 text-teal-200" aria-hidden="true" /> Accountable review</span>
                <span className="inline-flex items-center gap-2"><MapPin className="size-4 text-teal-200" aria-hidden="true" /> Location-aware reports</span>
              </div>
            </div>
            <div className="relative">
              <CityArtwork />
              <div className="absolute -bottom-5 left-5 right-5 z-[4] grid grid-cols-3 gap-2 rounded-2xl border border-white/70 bg-white/95 p-3 shadow-[0_18px_48px_rgba(4,20,30,.28)] backdrop-blur sm:left-8 sm:right-8 sm:p-4">
                <div className="rounded-xl bg-[#f3f7f7] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Start</p>
                  <p className="mt-1 text-xs font-bold text-slate-800 sm:text-sm">Your report</p>
                </div>
                <div className="rounded-xl bg-[#f3f7f7] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">In motion</p>
                  <p className="mt-1 text-xs font-bold text-slate-800 sm:text-sm">Team action</p>
                </div>
                <div className="rounded-xl bg-[#e6f4ef] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-700">Outcome</p>
                  <p className="mt-1 text-xs font-bold text-slate-800 sm:text-sm">Visible progress</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-b border-slate-200/70 bg-white">
          <div className="mx-auto grid max-w-[88rem] gap-5 px-5 py-8 sm:px-8 md:grid-cols-[auto_1fr] md:items-center md:gap-8">
            <span className="grid size-12 place-items-center rounded-2xl bg-[#e4f3f1] text-[#177e84]"><HeartHandshake className="size-6" aria-hidden="true" /></span>
            <p className="max-w-4xl text-lg font-semibold leading-7 tracking-tight text-slate-800 sm:text-xl">
              A small act of noticing can start a meaningful chain of care.
              <span className="mt-1 block text-sm font-normal leading-6 text-slate-500">WardWatch keeps that chain clear—from a neighborhood concern to a reviewed outcome.</span>
            </p>
          </div>
        </section>

        <section id="how-it-works" className="mx-auto max-w-[88rem] px-5 py-16 sm:px-8 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#16848a]">From signal to service</p>
            <h2 className="mt-3 text-3xl font-bold tracking-[-0.05em] text-slate-950 sm:text-4xl">A report should never disappear into the system.</h2>
            <p className="mt-4 leading-7 text-slate-600">WardWatch makes the path from reporting to resolution easier to understand for everyone involved.</p>
          </div>
          <div className="journey-path-grid mt-10 grid gap-4 md:grid-cols-2 md:gap-x-8 lg:grid-cols-4">
            {journey.map(({ number, title, copy, icon: Icon }) => (
              <article className="journey-step surface rounded-2xl p-5 sm:p-6" key={number}>
                <span className="journey-icon"><Icon className="size-4" aria-hidden="true" /></span>
                <div>
                  <p className="text-[10px] font-extrabold tracking-[0.16em] text-[#16848a]">{number}</p>
                  <h3 className="mt-2 text-base font-bold text-slate-950">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{copy}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="categories" className="border-y border-slate-200/70 bg-[#eef4f3]">
          <div className="mx-auto max-w-[88rem] px-5 py-16 sm:px-8 sm:py-20">
            <div className="flex flex-wrap items-end justify-between gap-5">
              <div className="max-w-2xl">
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#16848a]">Everyday places matter</p>
                <h2 className="mt-3 text-3xl font-bold tracking-[-0.05em] text-slate-950 sm:text-4xl">Help bring shared spaces back to life.</h2>
              </div>
              <p className="max-w-md text-sm leading-6 text-slate-600">Choose the closest report category, add a precise location, and give the responsible team the context they need.</p>
            </div>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {categories.map(([name, description, Icon], index) => (
                <article className="surface group rounded-2xl p-5 sm:p-6" key={name}>
                  <span className={`grid size-11 place-items-center rounded-[14px] ${index === 0 ? "bg-[#e7f2ef] text-[#287b68]" : index === 1 ? "bg-[#f3eee4] text-[#9a6b2e]" : index === 2 ? "bg-[#e8eef5] text-[#486a91]" : "bg-[#e8f2f1] text-[#177e84]"}`}>
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 font-bold text-slate-950">{name}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[88rem] px-5 py-16 sm:px-8 sm:py-20">
          <div className="relative overflow-hidden rounded-[1.8rem] bg-[#13394a] px-6 py-10 text-white sm:px-10 sm:py-12 lg:px-14">
            <div className="absolute -right-20 -top-32 size-96 rounded-full border border-white/10 shadow-[0_0_0_36px_rgba(255,255,255,.025),0_0_0_72px_rgba(255,255,255,.02)]" />
            <div className="relative max-w-2xl">
              <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-teal-200">Be part of the change</p>
              <h2 className="mt-3 text-3xl font-bold tracking-[-0.05em] sm:text-4xl">The next better street can begin with you.</h2>
              <p className="mt-4 text-sm leading-6 text-slate-300">Create an account to submit a concern and follow its progress through the WardWatch workflow.</p>
              <Link className="primary-button mt-6 bg-[#b7e5df] text-[#102b3b] hover:bg-[#d2f0eb]" href="/register">Make your voice heard <ArrowRight className="size-4" aria-hidden="true" /></Link>
            </div>
          </div>
        </section>
      </main>
      <footer className="site-footer border-t border-slate-200/70 bg-white">
        <div className="mx-auto flex max-w-[88rem] flex-wrap items-center justify-between gap-5 px-5 py-7 text-sm sm:px-8">
          <Link href="/" className="flex items-center gap-2 font-extrabold tracking-[-0.03em] text-slate-900">
            <span className="site-brand-mark grid size-8 place-items-center rounded-xl text-white"><ShieldCheck className="size-4" aria-hidden="true" /></span>
            WardWatch
          </Link>
          <p className="text-slate-500">A clearer path from community voice to civic action.</p>
          <div className="flex items-center gap-5 font-semibold text-slate-600">
            <Link href="/about" className="hover:text-slate-950">About</Link>
            <Link href="/login" className="hover:text-slate-950">Sign in</Link>
          </div>
        </div>
      </footer>
    </>
  );
}
