"use client";

import { useCallback, useEffect, useState } from "react";
import { LoaderCircle, Search } from "lucide-react";

type Department = { id: string; name: string };
type ApplicationRow = {
  id: string;
  applicant_id: string;
  organization_name: string;
  designation: string;
  official_email: string;
  contact_phone: string;
  department_id: string;
  department_name: string;
  approved_department_name: string | null;
  ward: { name: string; code: string } | null;
  jurisdiction_description: string;
  justification: string;
  status: string;
  review_notes: string | null;
  created_at: string;
  applicant: { full_name: string | null; phone: string | null } | null;
};
type HistoryItem = { id: string; event: string; from_status: string | null; to_status: string; created_at: string; details: Record<string, unknown> };
type StatusFilter = "PENDING" | "APPROVED" | "REJECTED" | "NEEDS_INFORMATION" | "";

export function AuthorityApplicationsWorkspace() {
  const [rows, setRows] = useState<ApplicationRow[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [status, setStatus] = useState<StatusFilter>("PENDING");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [retry, setRetry] = useState(0);

  const load = useCallback(async (signal: AbortSignal) => {
    setLoading(true);
    setError(undefined);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: "20" });
      if (status) params.set("status", status);
      if (search.trim()) params.set("search", search.trim());
      const [applicationsResponse, departmentsResponse] = await Promise.all([
        fetch(`/api/admin/authority-applications?${params}`, { signal }),
        fetch("/api/departments", { signal }),
      ]);
      const [applicationsPayload, departmentsPayload] = await Promise.all([
        applicationsResponse.json(),
        departmentsResponse.json(),
      ]);
      if (!applicationsResponse.ok) throw new Error(applicationsPayload.error ?? "Applications could not be loaded.");
      if (!departmentsResponse.ok) throw new Error(departmentsPayload.error ?? "Departments could not be loaded.");
      setRows(applicationsPayload.data.rows);
      setPageCount(Math.max(1, Math.ceil(applicationsPayload.data.total / 20)));
      setDepartments(departmentsPayload.data);
    } catch (requestError) {
      if (!signal.aborted) setError(requestError instanceof Error ? requestError.message : "Applications could not be loaded.");
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => void load(controller.signal), search.trim() ? 250 : 0);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [load, retry, search]);

  const refresh = () => setRetry((value) => value + 1);
  return (
    <section className="surface mt-7 overflow-hidden rounded-2xl">
      <div className="grid gap-3 border-b border-slate-100 p-5 sm:grid-cols-[minmax(0,1fr)_220px]">
        <label className="relative">
          <span className="sr-only">Search Authority applications</span>
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search office, designation or email" className="h-11 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
        </label>
        <label className="grid gap-1">
          <span className="sr-only">Filter applications by status</span>
          <select value={status} onChange={(event) => { setStatus(event.target.value as StatusFilter); setPage(1); }} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700">
            <option value="PENDING">Pending review</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="NEEDS_INFORMATION">Needs information</option>
            <option value="">All statuses</option>
          </select>
        </label>
      </div>
      {error ? (
        <div className="px-5 py-12 text-center"><p role="alert" className="text-sm text-red-700">{error}</p><button type="button" onClick={refresh} className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">Retry</button></div>
      ) : loading ? (
        <div role="status" aria-label="Loading Authority applications" className="space-y-3 p-5">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-xl bg-slate-100" />)}</div>
      ) : rows.length ? (
        <div className="divide-y divide-slate-100">
          {rows.map((application) => <ApplicationCard key={application.id} application={application} departments={departments} onReviewed={refresh} />)}
        </div>
      ) : (
        <div className="px-6 py-14 text-center"><h2 className="font-bold text-slate-900">{status === "PENDING" ? "No pending applications" : "No applications found"}</h2><p className="mt-2 text-sm text-slate-500">{status === "PENDING" ? "New Citizen applications will appear here for review." : "Try a different status or search term."}</p></div>
      )}
      {!error && pageCount > 1 && <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-40">Previous</button><span className="text-sm text-slate-500">Page {page} of {pageCount}</span><button type="button" disabled={page >= pageCount || loading} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-40">Next</button></div>}
    </section>
  );
}

function ApplicationCard({ application, departments, onReviewed }: {
  application: ApplicationRow;
  departments: Department[];
  onReviewed: () => void;
}) {
  const [finalDepartmentId, setFinalDepartmentId] = useState(application.department_id);
  const [reviewNotes, setReviewNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [history, setHistory] = useState<HistoryItem[]>();
  const [historyError, setHistoryError] = useState<string>();

  async function loadHistory() {
    if (history) return;
    try {
      const response = await fetch(`/api/admin/authority-applications/${application.id}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Application history could not be loaded.");
      setHistory(payload.data.history);
    } catch (requestError) {
      setHistoryError(requestError instanceof Error ? requestError.message : "Application history could not be loaded.");
    }
  }

  async function decide(decision: "APPROVED" | "REJECTED" | "NEEDS_INFORMATION") {
    setError(undefined);
    if (decision !== "APPROVED" && reviewNotes.trim().length < 10) {
      setError("Enter review remarks of at least 10 characters before rejecting or requesting information.");
      return;
    }
    if (decision === "APPROVED" && !finalDepartmentId) {
      setError("Choose the final department before approving.");
      return;
    }
    const action = decision === "APPROVED" ? "approve" : decision === "REJECTED" ? "reject" : "request more information";
    if (!window.confirm(`Are you sure you want to ${action} this Authority application?`)) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/authority-applications/${application.id}/review`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision, reviewNotes, finalDepartmentId: decision === "APPROVED" ? finalDepartmentId : undefined }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Application decision could not be saved.");
      onReviewed();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Application decision could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-bold text-slate-950">{application.applicant?.full_name || "Unnamed applicant"}</h2>
          <p className="mt-1 text-sm text-slate-600">{application.designation} · {application.organization_name}</p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">{application.status.replaceAll("_", " ")}</span>
      </div>
      <div className="mt-4 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
        <p><span className="font-semibold text-slate-700">Official email:</span> {application.official_email}</p>
        <p><span className="font-semibold text-slate-700">Contact:</span> {application.contact_phone}{application.applicant?.phone ? ` · Profile: ${application.applicant.phone}` : ""}</p>
        <p><span className="font-semibold text-slate-700">Requested department:</span> {application.department_name}</p>
        <p><span className="font-semibold text-slate-700">Jurisdiction:</span> {application.ward?.name ?? "Ward unavailable"}{application.ward?.code ? ` (${application.ward.code})` : ""}</p>
      </div>
      <details className="mt-4 rounded-xl border border-slate-200">
        <summary onClick={() => void loadHistory()} className="cursor-pointer px-4 py-3 text-sm font-semibold text-slate-700">Application details and history</summary>
        <div className="grid gap-4 border-t border-slate-100 p-4 text-sm sm:grid-cols-2">
          <p className="leading-6 text-slate-600 sm:col-span-2"><span className="font-semibold text-slate-800">Jurisdiction details:</span> {application.jurisdiction_description}</p>
          <p className="leading-6 text-slate-600 sm:col-span-2"><span className="font-semibold text-slate-800">Justification:</span> {application.justification}</p>
          {application.review_notes && <p className="leading-6 text-slate-600 sm:col-span-2"><span className="font-semibold text-slate-800">Latest remarks:</span> {application.review_notes}</p>}
          {historyError && <p role="alert" className="text-red-700 sm:col-span-2">{historyError}</p>}
          {history?.map((item) => <div key={item.id} className="text-xs text-slate-500 sm:col-span-2"><p>{item.event.replaceAll("_", " ")} · {item.from_status ? `${item.from_status} → ` : ""}{item.to_status} · {item.created_at.slice(0, 16).replace("T", " ")}</p>{typeof item.details.review_notes === "string" && item.details.review_notes && <p className="mt-1 text-slate-600">Reviewer remarks: {item.details.review_notes}</p>}</div>)}
          {!history && !historyError && <button type="button" onClick={() => void loadHistory()} className="text-left text-xs font-semibold text-indigo-700">Load application history</button>}
        </div>
      </details>

      {application.status === "PENDING" && (
        <div className="mt-5 grid gap-3 border-t border-slate-100 pt-5">
          <label className="grid gap-1.5 text-sm font-semibold text-slate-700 sm:max-w-sm">Final department<select value={finalDepartmentId} onChange={(event) => setFinalDepartmentId(event.target.value)} className="h-10 rounded-lg border border-slate-200 bg-white px-3 font-normal"><option value="">Select department</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
          <label className="grid gap-1.5 text-sm font-semibold text-slate-700">Review remarks<textarea value={reviewNotes} onChange={(event) => setReviewNotes(event.target.value)} maxLength={2000} className="min-h-20 rounded-lg border border-slate-200 p-3 font-normal" placeholder="Required for rejection or information requests; optional for approval." /></label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || !departments.length} onClick={() => void decide("APPROVED")} className="primary-button disabled:opacity-50">{busy && <LoaderCircle className="size-4 animate-spin" />}Approve and appoint Authority</button>
            <button type="button" disabled={busy} onClick={() => void decide("NEEDS_INFORMATION")} className="rounded-xl border border-amber-200 px-4 py-2.5 text-sm font-bold text-amber-800 hover:bg-amber-50 disabled:opacity-50">Request information</button>
            <button type="button" disabled={busy} onClick={() => void decide("REJECTED")} className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-50">Reject</button>
          </div>
        </div>
      )}
    </article>
  );
}
