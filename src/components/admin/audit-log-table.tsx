"use client";

import { Search } from "lucide-react";
import { useEffect, useState } from "react";

type AuditLog = { id: string; action: string; entity_type: string; entity_id: string | null; created_at: string };

export function AuditLogTable() {
  const [rows, setRows] = useState<AuditLog[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [retry, setRetry] = useState(0);
  const pageSize = 20;

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError(undefined);
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (search.trim()) params.set("search", search.trim());
      try {
        const response = await fetch(`/api/admin/audit-logs?${params}`, { signal: controller.signal });
        const payload = await response.json();
        if (!response.ok) {
          setError(payload.error ?? "Audit logs could not be loaded.");
          return;
        }
        setRows(payload.data.rows);
        setTotal(payload.data.total);
      } catch (requestError) {
        if (!controller.signal.aborted) setError(requestError instanceof Error ? requestError.message : "Audit logs could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, search.trim() ? 250 : 0);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [page, search, retry]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section className="mt-7 max-w-5xl">
      <div className="surface grid gap-3 rounded-t-2xl border-b border-slate-100 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <label className="relative">
          <span className="sr-only">Search action, entity type, or entity ID</span>
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search actions or entity identifiers" className="h-11 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
        </label>
        <p aria-live="polite" className="text-sm text-slate-500">{loading ? "Loading audit records…" : `${total.toLocaleString()} records · read-only`}</p>
      </div>
      {error ? (
        <div className="surface rounded-b-2xl px-5 py-12 text-center">
          <p role="alert" className="text-sm text-red-700">{error}</p>
          <button type="button" onClick={() => setRetry((value) => value + 1)} className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Retry</button>
        </div>
      ) : loading ? (
        <div role="status" aria-label="Loading audit logs" className="surface space-y-3 rounded-b-2xl p-5">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-20 animate-pulse rounded-lg bg-slate-100" />)}</div>
      ) : rows.length ? (
        <div className="surface divide-y divide-slate-100 rounded-b-2xl">
          {rows.map((log) => (
            <article key={log.id} className="px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-bold text-slate-950">{log.action.replaceAll("_", " ")}</h2>
                <time dateTime={log.created_at} className="text-xs text-slate-500">{new Date(log.created_at).toLocaleString()}</time>
              </div>
              <p className="mt-2 text-sm text-slate-600">{log.entity_type}{log.entity_id ? ` · ${log.entity_id}` : ""}</p>
            </article>
          ))}
        </div>
      ) : (
        <div className="surface rounded-b-2xl px-6 py-14 text-center">
          <h2 className="font-bold text-slate-950">No audit records found</h2>
          <p className="mt-2 text-sm text-slate-500">Try another search or check again after a workflow action is recorded.</p>
        </div>
      )}
      {!error && pageCount > 1 && <nav aria-label="Audit log pages" className="mt-4 flex items-center justify-between"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-40">Previous</button><span className="text-sm text-slate-500">Page {page} of {pageCount}</span><button type="button" disabled={page >= pageCount || loading} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-40">Next</button></nav>}
    </section>
  );
}
