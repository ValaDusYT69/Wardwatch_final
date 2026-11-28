export function AdminPageLoading() {
  return (
    <main className="px-5 py-7 sm:px-8" role="status" aria-busy="true">
      <span className="sr-only">Loading administration workspace</span>
      <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
      <div className="mt-3 h-9 w-64 max-w-full animate-pulse rounded-lg bg-slate-200" />
      <div className="surface mt-7 space-y-4 rounded-2xl p-5" aria-hidden="true">
        <div className="h-5 w-44 animate-pulse rounded bg-slate-100" />
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-12 animate-pulse rounded-lg bg-slate-100" />
        ))}
      </div>
    </main>
  );
}
