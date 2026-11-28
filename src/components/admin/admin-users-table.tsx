"use client";

import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { USER_ROLES } from "@/types/workflow";

type UserRow = { id: string; full_name: string | null; role: string; phone: string | null; created_at: string };

export function AdminUsersTable() {
  const [rows, setRows] = useState<UserRow[]>([]);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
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
      if (role) params.set("role", role);
      try {
        const response = await fetch(`/api/admin/users?${params}`, { signal: controller.signal });
        const payload = await response.json();
        if (!response.ok) {
          setError(payload.error ?? "Users could not be loaded.");
          return;
        }
        setRows(payload.data.rows);
        setTotal(payload.data.total);
      } catch (requestError) {
        if (!controller.signal.aborted) setError(requestError instanceof Error ? requestError.message : "Users could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, search.trim() ? 250 : 0);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [page, search, role, retry]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section className="surface mt-7 overflow-hidden rounded-2xl">
      <div className="grid gap-3 border-b border-slate-100 p-5 sm:grid-cols-[minmax(0,1fr)_220px]">
        <label className="relative">
          <span className="sr-only">Search user names</span>
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search registered users" className="h-11 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
        </label>
        <label>
          <span className="sr-only">Filter by role</span>
          <select value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700">
            <option value="">All roles</option>
            {USER_ROLES.map((item) => <option value={item} key={item}>{item}</option>)}
          </select>
        </label>
      </div>
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
        <p aria-live="polite" className="text-sm text-slate-600">{loading ? "Loading users…" : `${total.toLocaleString()} registered ${total === 1 ? "user" : "users"}`}</p>
        <span className="text-xs text-slate-500">Read-only directory</span>
      </div>
      {error ? (
        <div className="px-5 py-12 text-center">
          <p role="alert" className="text-sm text-red-700">{error}</p>
          <button type="button" onClick={() => setRetry((value) => value + 1)} className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Retry</button>
        </div>
      ) : loading ? (
        <div role="status" aria-label="Loading users" className="space-y-3 p-5">{Array.from({ length: 5 }, (_, index) => <div key={index} className="h-12 animate-pulse rounded-lg bg-slate-100" />)}</div>
      ) : rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-3">Name</th><th className="px-4 py-3">Role</th><th className="px-5 py-3">Phone</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((user) => <tr className="hover:bg-slate-50" key={user.id}><td className="px-5 py-4 font-bold text-slate-900">{user.full_name || "Unnamed user"}</td><td className="px-4 py-4"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{user.role}</span></td><td className="px-5 py-4 text-slate-500">{user.phone || "Not provided"}</td></tr>)}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="px-5 py-14 text-center text-sm text-slate-500">No registered users match these filters.</p>
      )}
      {!error && pageCount > 1 && <nav aria-label="User pages" className="flex items-center justify-between border-t border-slate-100 px-5 py-4"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-40">Previous</button><span className="text-sm text-slate-500">Page {page} of {pageCount}</span><button type="button" disabled={page >= pageCount || loading} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-40">Next</button></nav>}
    </section>
  );
}
