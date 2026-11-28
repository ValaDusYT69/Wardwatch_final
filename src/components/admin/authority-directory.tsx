"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type AuthorityItem = {
  id: string;
  full_name: string | null;
  phone: string | null;
  is_active: boolean;
  appointment_status: "ACTIVE" | "INACTIVE" | "REVOKED";
  department_id: string | null;
  department_name: string | null;
  active_tasks: number;
  completed_tasks: number;
  appointment: {
    organization_name: string;
    designation: string;
    official_email: string;
    contact_phone: string;
    approved_department_id: string | null;
    reviewed_at: string | null;
  } | null;
};

type Department = { id: string; name: string };
type AuthorityDetails = {
  applications: Array<{
    id: string;
    organization_name: string;
    designation: string;
    official_email: string;
    status: string;
    review_notes: string | null;
    reviewed_at: string | null;
  }>;
  applicationHistory: Array<{
    id: string;
    event: string;
    from_status: string | null;
    to_status: string;
    created_at: string;
  }>;
  appointmentHistory: Array<{
    id: string;
    action: string;
    actor_name: string;
    previous_department_id: string | null;
    department_id: string | null;
    created_at: string;
  }>;
  activeAssignments: Array<{
    id: string;
    report_id: string;
    department_id: string;
    report: { title: string; reference_number: string; status: string };
  }>;
};
type AppointmentStatus = "all" | AuthorityItem["appointment_status"];

export function AuthorityDirectory({
  authorities,
  departments,
}: {
  authorities: AuthorityItem[];
  departments: Department[];
}) {
  const [query, setQuery] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [appointmentStatus, setAppointmentStatus] = useState<AppointmentStatus>("all");
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return authorities.filter((authority) => {
      const matchesDepartment = !departmentId || authority.department_id === departmentId;
      const matchesStatus = appointmentStatus === "all" || authority.appointment_status === appointmentStatus;
      const matchesSearch = !search || (authority.full_name ?? "").toLowerCase().includes(search);
      return matchesDepartment && matchesStatus && matchesSearch;
    });
  }, [authorities, appointmentStatus, departmentId, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);

  function resetPage() {
    setPage(1);
  }

  return (
    <section>
      <div className="surface mb-5 grid gap-3 rounded-2xl p-4 sm:grid-cols-[minmax(0,1fr)_220px_180px]">
        <label className="relative">
          <span className="sr-only">Search Authority names</span>
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input value={query} onChange={(event) => { setQuery(event.target.value); resetPage(); }} placeholder="Search Authorities" className="h-11 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
        </label>
        <label>
          <span className="sr-only">Filter by department</span>
          <select value={departmentId} onChange={(event) => { setDepartmentId(event.target.value); resetPage(); }} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700">
            <option value="">All departments</option>
            {departments.map((department) => <option value={department.id} key={department.id}>{department.name}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Filter by appointment status</span>
          <select value={appointmentStatus} onChange={(event) => { setAppointmentStatus(event.target.value as AppointmentStatus); resetPage(); }} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700">
            <option value="all">All statuses</option>
            <option value="ACTIVE">Active appointment</option>
            <option value="INACTIVE">Inactive account</option>
            <option value="REVOKED">Revoked appointment</option>
          </select>
        </label>
      </div>

      <p className="mb-3 text-sm text-slate-500" aria-live="polite">
        {filtered.length} {filtered.length === 1 ? "Authority" : "Authorities"}
      </p>
      {visible.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((authority) => (
            <AuthorityCard
              key={authority.id}
              authority={authority}
              departments={departments}
              authorities={authorities}
            />
          ))}
        </div>
      ) : (
        <div className="surface rounded-2xl px-6 py-16 text-center">
          <h2 className="font-bold text-slate-950">{authorities.length ? "No matching Authorities" : "No eligible Authority profiles"}</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">
            {authorities.length
              ? "Try another name, department, or appointment status."
              : "Only registered profiles with the AUTHORITY role appear here. No user accounts are generated by this directory."}
          </p>
        </div>
      )}
      {pageCount > 1 && (
        <nav aria-label="Authority pages" className="mt-5 flex items-center justify-between">
          <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40">Previous</button>
          <span className="text-sm text-slate-500">Page {page} of {pageCount}</span>
          <button type="button" disabled={page >= pageCount} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40">Next</button>
        </nav>
      )}
    </section>
  );
}

function AuthorityCard({ authority, departments, authorities }: {
  authority: AuthorityItem;
  departments: Department[];
  authorities: AuthorityItem[];
}) {
  const router = useRouter();
  const [nextDepartmentId, setNextDepartmentId] = useState(authority.department_id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [details, setDetails] = useState<AuthorityDetails>();
  const [detailsError, setDetailsError] = useState<string>();
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [selectedAssignees, setSelectedAssignees] = useState<Record<string, string>>({});
  const [busyAssignmentId, setBusyAssignmentId] = useState<string>();
  const [detailsKey, setDetailsKey] = useState(0);

  async function loadDetails() {
    if (details || loadingDetails) return;
    setLoadingDetails(true);
    setDetailsError(undefined);
    try {
      const response = await fetch(`/api/authorities/${authority.id}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Authority history could not be loaded.");
      setDetails(payload.data);
    } catch (requestError) {
      setDetailsError(requestError instanceof Error ? requestError.message : "Authority history could not be loaded.");
    } finally {
      setLoadingDetails(false);
    }
  }

  async function reassign() {
    if (!nextDepartmentId || nextDepartmentId === authority.department_id) return;
    const departmentName = departments.find((department) => department.id === nextDepartmentId)?.name ?? "the selected department";
    if (!window.confirm(`Reassign ${authority.full_name || "this Authority"} to ${departmentName}? Active tasks must be resolved or reassigned first.`)) return;
    setBusy(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const response = await fetch(`/api/authorities/${authority.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ departmentId: nextDepartmentId }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Authority reassignment failed.");
      setNotice("Department reassigned and recorded in appointment history.");
      setDetails(undefined);
      setDetailsKey((value) => value + 1);
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Authority reassignment failed.");
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    if (!window.confirm(`Revoke ${authority.full_name || "this Authority"}'s appointment? The account and submitted reports will be preserved. Active tasks must be resolved or reassigned first.`)) return;
    setBusy(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const response = await fetch(`/api/authorities/${authority.id}`, { method: "DELETE" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Authority revocation failed.");
      setNotice("Authority appointment revoked. The account and submitted reports were preserved.");
      setDetails(undefined);
      setDetailsKey((value) => value + 1);
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Authority revocation failed.");
    } finally {
      setBusy(false);
    }
  }

  async function reassignTask(assignmentId: string) {
    const authorityId = selectedAssignees[assignmentId];
    if (!authorityId) return;
    const selectedAuthority = authorities.find((item) => item.id === authorityId);
    if (!window.confirm(`Reassign this task to ${selectedAuthority?.full_name || "the selected Authority"}? The task's current status will be preserved and the change will be audited.`)) return;
    setBusyAssignmentId(assignmentId);
    setError(undefined);
    setNotice(undefined);
    try {
      const response = await fetch(`/api/authorities/${authority.id}/assignments/${assignmentId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ authorityId }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Active task reassignment failed.");
      setNotice("Active task reassigned and recorded in the audit history.");
      setDetails(undefined);
      setDetailsKey((value) => value + 1);
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Active task reassignment failed.");
    } finally {
      setBusyAssignmentId(undefined);
    }
  }

  return (
    <article className="surface rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-indigo-50 text-sm font-bold text-indigo-700">
            {(authority.full_name || "A").charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h2 className="truncate font-bold text-slate-950">{authority.full_name || "Unnamed Authority"}</h2>
            {authority.department_name
              ? <p className="mt-1 truncate text-sm text-slate-500">{authority.department_name}</p>
              : <p className="mt-1 text-sm font-semibold text-amber-700">Department not assigned</p>}
          </div>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${authority.appointment_status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : authority.appointment_status === "REVOKED" ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600"}`}>
          {authority.appointment_status === "ACTIVE" ? "Active" : authority.appointment_status === "REVOKED" ? "Revoked" : "Inactive"}
        </span>
      </div>
      <dl className="mt-4 grid gap-2 border-t border-slate-100 pt-4 text-sm">
        <div className="flex justify-between gap-2"><dt className="text-slate-500">Contact</dt><dd className="text-right text-slate-700">{authority.phone || authority.appointment?.contact_phone || "Not provided"}</dd></div>
        {authority.appointment && <>
          <div className="flex justify-between gap-2"><dt className="text-slate-500">Organization</dt><dd className="text-right text-slate-700">{authority.appointment.organization_name}</dd></div>
          <div className="flex justify-between gap-2"><dt className="text-slate-500">Designation</dt><dd className="text-right text-slate-700">{authority.appointment.designation}</dd></div>
          <div className="flex justify-between gap-2"><dt className="text-slate-500">Official email</dt><dd className="break-all text-right text-slate-700">{authority.appointment.official_email}</dd></div>
        </>}
      </dl>
      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
        <div><dt className="text-xs font-semibold text-slate-500">Active workload</dt><dd className="mt-1 text-2xl font-bold text-slate-900">{authority.active_tasks}</dd></div>
        <div><dt className="text-xs font-semibold text-slate-500">Resolved tasks</dt><dd className="mt-1 text-2xl font-bold text-slate-900">{authority.completed_tasks}</dd></div>
      </dl>
      {authority.active_tasks > 0 && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">Resolve or reassign active tasks before changing this Authority&apos;s department or appointment.</p>}
      {authority.appointment_status === "REVOKED" ? (
        <p className="mt-4 border-t border-slate-100 pt-4 text-xs text-slate-500">The Authority appointment was revoked. The registered account and reports remain preserved.</p>
      ) : <div className="mt-4 grid gap-2 border-t border-slate-100 pt-4">
        <label className="grid gap-1 text-xs font-semibold text-slate-600">
          Reassign department
          <select value={nextDepartmentId} onChange={(event) => setNextDepartmentId(event.target.value)} disabled={!authority.is_active || authority.active_tasks > 0 || busy} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal disabled:opacity-50">
            <option value="">Choose department</option>
            {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy || !authority.is_active || authority.active_tasks > 0 || !nextDepartmentId || nextDepartmentId === authority.department_id} onClick={() => void reassign()} className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45">Reassign</button>
          <button type="button" disabled={busy || authority.active_tasks > 0} onClick={() => void revoke()} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45">Revoke appointment</button>
        </div>
      </div>}
      <details key={detailsKey} className="mt-4 border-t border-slate-100 pt-3" onToggle={(event) => { if (event.currentTarget.open) void loadDetails(); }}>
        <summary className="cursor-pointer text-sm font-semibold text-indigo-700">Profile and appointment history</summary>
        <div className="mt-3 space-y-3 text-xs text-slate-600">
          {loadingDetails && <p role="status">Loading Authority history…</p>}
          {detailsError && <p role="alert" className="text-red-700">{detailsError}</p>}
          {details?.appointmentHistory.map((item) => (
            <p key={item.id}>
              {item.action.replaceAll("_", " ")}{item.previous_department_id || item.department_id
                ? ` · ${departments.find((department) => department.id === item.previous_department_id)?.name ?? "No department"} → ${departments.find((department) => department.id === item.department_id)?.name ?? "No department"}`
                : ""} · {item.actor_name} · {item.created_at.slice(0, 16).replace("T", " ")}
            </p>
          ))}
          {details?.applicationHistory.map((item) => (
            <p key={item.id}>
              Application {item.event.replaceAll("_", " ")} · {item.from_status ? `${item.from_status} → ` : ""}{item.to_status} · {item.created_at.slice(0, 16).replace("T", " ")}
            </p>
          ))}
          {details?.activeAssignments.map((assignment) => (
            <div key={assignment.id} className="grid gap-2 rounded-lg bg-amber-50 p-3 sm:grid-cols-[minmax(0,1fr)_180px_auto] sm:items-center">
              <p className="font-semibold text-slate-800">{assignment.report.reference_number} · {assignment.report.title} · {assignment.report.status.replaceAll("_", " ")}</p>
              <label className="sr-only" htmlFor={`reassign-${assignment.id}`}>Reassign task to another Authority</label>
              <select
                id={`reassign-${assignment.id}`}
                value={selectedAssignees[assignment.id] ?? ""}
                onChange={(event) => setSelectedAssignees((current) => ({ ...current, [assignment.id]: event.target.value }))}
                disabled={Boolean(busyAssignmentId)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs"
              >
                <option value="">Select Authority</option>
                {authorities.filter((item) => item.id !== authority.id && item.is_active && item.appointment_status !== "REVOKED").map((item) => (
                  <option value={item.id} key={item.id}>{item.full_name || "Unnamed Authority"} · {item.department_name || "No department"}</option>
                ))}
              </select>
              <button
                type="button"
                disabled={Boolean(busyAssignmentId) || !selectedAssignees[assignment.id]}
                onClick={() => void reassignTask(assignment.id)}
                className="rounded-lg border border-amber-300 px-3 py-2 text-xs font-bold text-amber-900 disabled:opacity-45"
              >
                {busyAssignmentId === assignment.id ? "Working…" : "Reassign task"}
              </button>
            </div>
          ))}
          {details && !details.activeAssignments.length && <p>No active tasks require reassignment.</p>}
          {details && !details.appointmentHistory.length && !details.applicationHistory.length && <p>No appointment or application history is recorded.</p>}
          {details?.applications.map((application) => (
            <div key={application.id} className="rounded-lg bg-slate-50 p-3">
              <p className="font-semibold text-slate-800">{application.organization_name} · {application.designation} · {application.status}</p>
              <p className="mt-1">{application.official_email}{application.reviewed_at ? ` · Reviewed ${application.reviewed_at.slice(0, 10)}` : ""}</p>
              {application.review_notes && <p className="mt-1">Review remarks: {application.review_notes}</p>}
            </div>
          ))}
        </div>
      </details>
      {notice && <p role="status" className="mt-3 text-xs font-semibold text-emerald-700">{notice}</p>}
      {error && <p role="alert" className="mt-3 text-xs text-red-700">{error}</p>}
    </article>
  );
}
