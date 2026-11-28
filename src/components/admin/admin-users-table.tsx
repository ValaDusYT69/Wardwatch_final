"use client";

import { Search } from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import { USER_ROLES } from "@/types/workflow";

type UserRow = { id: string; full_name: string | null; role: string; phone: string | null; is_active: boolean | null; created_at: string };
type StatusHistoryRow = {
  id: string;
  previous_is_active: boolean;
  is_active: boolean;
  reason: string | null;
  actor_name: string;
  created_at: string;
};

export function AdminUsersTable({ canManageAppointments }: { canManageAppointments: boolean }) {
  const [rows, setRows] = useState<UserRow[]>([]);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState<"ACTIVE" | "INACTIVE" | "">("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [busyId, setBusyId] = useState<string>();
  const [statusBusyId, setStatusBusyId] = useState<string>();
  const [historyFor, setHistoryFor] = useState<string>();
  const [historyRows, setHistoryRows] = useState<StatusHistoryRow[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string>();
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
      if (status) params.set("status", status);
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
  }, [page, search, role, status, retry]);

  async function changeAppointment(user: UserRow, appoint: boolean) {
    const action = appoint ? "appoint this Citizen as an Admin" : "revoke this Admin appointment";
    if (!window.confirm(`Are you sure you want to ${action}? This will be recorded in the appointment history.`)) return;
    setBusyId(user.id);
    setError(undefined);
    setNotice(undefined);
    try {
      const response = await fetch(
        `/api/super-admin/${appoint ? "users" : "admins"}/${user.id}`,
        { method: appoint ? "POST" : "DELETE" },
      );
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "The appointment change could not be completed.");
      setNotice(appoint
        ? `${user.full_name || "Citizen"} was appointed as an Admin.`
        : `${user.full_name || "Admin"} is now a Citizen.`);
      setRetry((value) => value + 1);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The appointment change could not be completed.");
    } finally {
      setBusyId(undefined);
    }
  }

  async function changeCitizenStatus(user: UserRow) {
    if (user.role !== "CITIZEN" || user.is_active === null) return;
    const isActive = !user.is_active;
    const reason = window.prompt(
      `${isActive ? "Enter the reason for reactivating" : "Enter the reason for suspending"} ${user.full_name || "this Citizen"} (10–1000 characters):`,
    );
    if (reason === null) return;
    if (reason.trim().length < 10 || reason.trim().length > 1000) {
      setError("Enter a reason between 10 and 1000 characters.");
      return;
    }
    if (!window.confirm(`Confirm ${isActive ? "reactivation" : "suspension"} of this Citizen account?`)) return;

    setStatusBusyId(user.id);
    setError(undefined);
    setNotice(undefined);
    try {
      const response = await fetch(`/api/admin/users/${user.id}/status`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isActive, reason: reason.trim() }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Citizen account status could not be changed.");
      setNotice(`${user.full_name || "Citizen"} was ${isActive ? "reactivated" : "suspended"}.`);
      setRetry((value) => value + 1);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Citizen account status could not be changed.");
    } finally {
      setStatusBusyId(undefined);
    }
  }

  async function toggleStatusHistory(userId: string) {
    if (historyFor === userId) {
      setHistoryFor(undefined);
      return;
    }
    setHistoryFor(userId);
    setHistoryRows([]);
    setHistoryError(undefined);
    setHistoryLoading(true);
    try {
      const response = await fetch(`/api/admin/users/${userId}/status`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Account history could not be loaded.");
      setHistoryRows(payload.data);
    } catch (requestError) {
      setHistoryError(requestError instanceof Error ? requestError.message : "Account history could not be loaded.");
    } finally {
      setHistoryLoading(false);
    }
  }

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section className="surface mt-7 overflow-hidden rounded-2xl">
      <div className="grid gap-3 border-b border-slate-100 p-5 sm:grid-cols-[minmax(0,1fr)_190px_190px]">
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
        <label>
          <span className="sr-only">Filter by account status</span>
          <select value={status} onChange={(event) => { setStatus(event.target.value as typeof status); setPage(1); }} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700">
            <option value="">All account statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Suspended</option>
          </select>
        </label>
      </div>
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
        <p aria-live="polite" className="text-sm text-slate-600">{loading ? "Loading users…" : error ? "User directory unavailable" : `${total.toLocaleString()} registered ${total === 1 ? "user" : "users"}`}</p>
        <span className="text-xs text-slate-500">{canManageAppointments ? "Super Admin appointment controls" : "Role changes restricted"}</span>
      </div>
      {notice && <p role="status" className="mx-5 mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}
      {error ? (
        <div className="px-5 py-12 text-center">
          <p role="alert" className="text-sm text-red-700">{error}</p>
          <button type="button" onClick={() => setRetry((value) => value + 1)} className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Retry</button>
        </div>
      ) : loading ? (
        <div role="status" aria-label="Loading users" className="space-y-3 p-5">{Array.from({ length: 5 }, (_, index) => <div key={index} className="h-12 animate-pulse rounded-lg bg-slate-100" />)}</div>
      ) : rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-3">Name</th><th className="px-4 py-3">Role</th><th className="px-5 py-3">Phone</th><th className="px-4 py-3">Account status</th><th className="px-4 py-3">Citizen account</th>{canManageAppointments && <th className="px-5 py-3 text-right">Appointment</th>}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((user) => {
                const appoint = user.role === "CITIZEN";
                const canChange = canManageAppointments && (appoint ? user.is_active === true : user.role === "ADMIN");
                return (
                  <Fragment key={user.id}>
                    <tr className="hover:bg-slate-50">
                      <td className="px-5 py-4 font-bold text-slate-900">{user.full_name || "Unnamed user"}</td>
                      <td className="px-4 py-4"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{user.role}</span></td>
                      <td className="px-5 py-4 text-slate-500">{user.phone || "Not provided"}</td>
                      <td className="px-4 py-4">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${user.is_active === true ? "bg-emerald-50 text-emerald-800" : user.is_active === false ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600"}`}>
                          {user.is_active === true ? "Active" : user.is_active === false ? "Suspended" : "Unavailable"}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        {appoint ? (
                          user.is_active === null ? (
                            <span className="text-xs text-slate-500">Requires account-status migration</span>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              <button type="button" disabled={Boolean(statusBusyId)} onClick={() => void changeCitizenStatus(user)} className={`rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50 ${user.is_active ? "border border-red-200 text-red-700 hover:bg-red-50" : "bg-emerald-600 text-white hover:bg-emerald-700"}`}>
                                {statusBusyId === user.id ? "Working…" : user.is_active ? "Suspend" : "Reactivate"}
                              </button>
                              <button type="button" onClick={() => void toggleStatusHistory(user.id)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                                {historyFor === user.id ? "Hide history" : "History"}
                              </button>
                            </div>
                          )
                        ) : <span className="text-xs text-slate-400">Citizen accounts only</span>}
                      </td>
                      {canManageAppointments && (
                        <td className="px-5 py-4 text-right">
                          {canChange ? (
                            <button
                              type="button"
                              disabled={Boolean(busyId)}
                              onClick={() => void changeAppointment(user, appoint)}
                              className={`rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50 ${appoint ? "bg-indigo-600 text-white hover:bg-indigo-700" : "border border-red-200 text-red-700 hover:bg-red-50"}`}
                            >
                              {busyId === user.id ? "Working…" : appoint ? "Appoint as Admin" : "Revoke Admin"}
                            </button>
                          ) : user.role === "CITIZEN" ? (
                            <span className="text-xs text-slate-500">
                              {user.is_active === false ? "Inactive account" : "Active status unavailable"}
                            </span>
                          ) : null}
                        </td>
                      )}
                    </tr>
                    {historyFor === user.id && (
                      <tr className="bg-slate-50">
                        <td colSpan={canManageAppointments ? 6 : 5} className="px-5 py-4">
                          <h3 className="text-sm font-bold text-slate-800">Account status history</h3>
                          {historyLoading ? <p role="status" className="mt-2 text-sm text-slate-500">Loading history…</p>
                            : historyError ? <p role="alert" className="mt-2 text-sm text-red-700">{historyError}</p>
                              : historyRows.length ? (
                                <ol className="mt-3 space-y-3">
                                  {historyRows.map((entry) => (
                                    <li key={entry.id} className="border-l-2 border-indigo-200 pl-3 text-sm">
                                      <p className="font-semibold text-slate-800">
                                        {entry.previous_is_active ? "Active" : "Suspended"} → {entry.is_active ? "Active" : "Suspended"} · {entry.actor_name}
                                      </p>
                                      <time dateTime={entry.created_at} className="text-xs text-slate-500">{new Date(entry.created_at).toLocaleString()}</time>
                                      {entry.reason && <p className="mt-1 whitespace-pre-wrap text-slate-600">{entry.reason}</p>}
                                    </li>
                                  ))}
                                </ol>
                              ) : <p className="mt-2 text-sm text-slate-500">No account status changes recorded.</p>}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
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
