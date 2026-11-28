export default function AdminWorkspaceLoading() {
  return (
    <main role="status" aria-label="Loading administration workspace" className="px-5 py-7 sm:px-8">
      <span className="sr-only">Loading administration workspace…</span>
      <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
      <div className="mt-3 h-9 w-64 max-w-full animate-pulse rounded-lg bg-slate-200" />
      <section className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="surface rounded-2xl p-5">
            <div className="h-4 w-32 animate-pulse rounded bg-slate-100" />
            <div className="mt-3 h-9 w-20 animate-pulse rounded-lg bg-slate-100" />
            <div className="mt-3 h-3 w-40 animate-pulse rounded bg-slate-100" />
          </div>
        ))}
      </section>
      <section className="surface mt-7 space-y-4 rounded-2xl p-5">
        <div className="h-5 w-44 animate-pulse rounded bg-slate-100" />
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-12 animate-pulse rounded-lg bg-slate-100" />
        ))}
      </section>
    </main>
  );
}
