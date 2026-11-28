"use client";

import { useEffect, useState } from "react";
import { LoaderCircle, Search } from "lucide-react";

type UserRow = { id: string; full_name: string | null; phone: string | null; created_at: string; is_active?: boolean | null };
type View = "admins" | "citizens";

export function AdminAppointmentsWorkspace() {
  const [view, setView] = useState<View>("admins");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<UserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [retry, setRetry] = useState(0);
  const pageSize = 20;

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError(undefined);
      setNotice(undefined);
      try {
        const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
        if (search.trim()) params.set("search", search.trim());
        const response = await fetch(`/api/super-admin/${view === "admins" ? "admins" : "users"}?${params}`, { signal: controller.signal });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Accounts could not be loaded.");
        setRows(payload.data.rows);
        setTotal(payload.data.total);
      } catch (requestError) {
        if (!controller.signal.aborted) setError(requestError instanceof Error ? requestError.message : "Accounts could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, search.trim() ? 250 : 0);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [page, pageSize, retry, search, view]);

  async function changeAppointment(user: UserRow, appoint: boolean) {
    const verb = appoint ? "appoint this Citizen as an Administrator" : "revoke this Administrator appointment";
    if (!window.confirm(`Are you sure you want to ${verb}? This change will be recorded in the audit history.`)) return;
    setBusyId(user.id);
    setError(undefined);
    setNotice(undefined);
    try {
      const response = await fetch(`/api/super-admin/${appoint ? "users" : "admins"}/${user.id}`, {
        method: appoint ? "POST" : "DELETE",
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "The appointment change could not be completed.");
      setNotice(appoint ? `${user.full_name || "User"} was appointed as an Administrator.` : `${user.full_name || "Administrator"} is now a Citizen.`);
      setRetry((value) => value + 1);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The appointment change could not be completed.");
    } finally {
      setBusyId(undefined);
    }
  }

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return (
    <section className="surface mt-7 overflow-hidden rounded-2xl">
      <div className="flex flex-wrap gap-2 border-b border-slate-100 p-4">
        <button type="button" onClick={() => { setView("admins"); setPage(1); }} className={`rounded-lg px-4 py-2 text-sm font-bold ${view === "admins" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>Administrators</button>
        <button type="button" onClick={() => { setView("citizens"); setPage(1); }} className={`rounded-lg px-4 py-2 text-sm font-bold ${view === "citizens" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>Appoint a Citizen</button>
      </div>
      <div className="border-b border-slate-100 p-5">
        <label className="relative block">
          <span className="sr-only">Search {view === "admins" ? "Administrators" : "Citizens"}</span>
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder={view === "admins" ? "Search appointed Admins" : "Search existing registered Citizens"} className="h-11 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 sm:max-w-xl" />
        </label>
      </div>
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3"><p aria-live="polite" className="text-sm text-slate-600">{loading ? "Loading accounts…" : `${total.toLocaleString()} ${view === "admins" ? "Administrators" : "eligible Citizens"}`}</p><span className="text-xs text-slate-500">Database-backed accounts</span></div>
      {error && <div className="px-5 pt-4"><p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p></div>}
      {notice && <p role="status" className="mx-5 mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}
      {loading ? (
        <div role="status" aria-label="Loading accounts" className="space-y-3 p-5">{Array.from({ length: 5 }, (_, index) => <div key={index} className="h-14 animate-pulse rounded-lg bg-slate-100" />)}</div>
      ) : rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-3">Registered account</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Status</th><th className="px-5 py-3 text-right">Action</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((user) => <tr key={user.id} className="hover:bg-slate-50">
                <td className="px-5 py-4"><p className="font-bold text-slate-900">{user.full_name || "Unnamed user"}</p><p className="mt-1 text-xs text-slate-500">Registered {user.created_at.slice(0, 10)}</p></td>
                <td className="px-4 py-4 text-slate-600">{user.phone || "Not provided"}</td>
                <td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${user.is_active === true ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{user.is_active === true ? "Active" : user.is_active === false ? "Inactive" : "Status unavailable"}</span></td>
                <td className="px-5 py-4 text-right"><button type="button" disabled={Boolean(busyId) || (view === "citizens" && user.is_active !== true)} onClick={() => void changeAppointment(user, view === "citizens")} className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50 ${view === "admins" ? "border border-red-200 text-red-700 hover:bg-red-50" : "bg-indigo-600 text-white hover:bg-indigo-700"}`}>{busyId === user.id && <LoaderCircle className="size-3.5 animate-spin" />}{view === "admins" ? "Revoke Admin" : user.is_active === true ? "Appoint Admin" : "Account status required"}</button></td>
              </tr>)}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="px-6 py-14 text-center"><h2 className="font-bold text-slate-900">{view === "admins" ? "No Admin accounts found" : search.trim() ? "No eligible registered Citizen matches" : "Search registered Citizens"}</h2><p className="mt-2 text-sm text-slate-500">{view === "admins" ? "Admin appointments and revocations will appear here." : "Only existing active Citizen profiles can be appointed. No account is created by this workflow."}</p></div>
      )}
      {!loading && pageCount > 1 && <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-40">Previous</button><span className="text-sm text-slate-500">Page {page} of {pageCount}</span><button type="button" disabled={page >= pageCount} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-40">Next</button></div>}
    </section>
  );
}
