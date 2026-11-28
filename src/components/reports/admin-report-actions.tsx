"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Authority = { id: string; full_name: string | null; department_id: string | null };
type Department = { id: string; name: string };
type PendingAction = {
  label: string;
  path: string;
  body?: Record<string, string>;
  tone?: "danger" | "primary" | "success";
};

export function AdminReportActions({
  reportId,
  status,
  resolutionId,
  authorities,
  departments,
  assignmentOptionsError,
}: {
  reportId: string;
  status: string;
  resolutionId?: string;
  authorities: Authority[];
  departments: Department[];
  assignmentOptionsError?: string;
}) {
  const [remarks, setRemarks] = useState("");
  const [authorityId, setAuthorityId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [pendingAction, setPendingAction] = useState<PendingAction>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const [error, setError] = useState<string>();
  const router = useRouter();

  function prepareAction(action: PendingAction, minimumReason = 0) {
    setMessage(undefined);
    setError(undefined);
    if (minimumReason && remarks.trim().length < minimumReason) {
      setError(`Add a reason of at least ${minimumReason} characters before continuing.`);
      return;
    }
    setPendingAction(action);
  }

  async function confirmAction() {
    if (!pendingAction || busy) return;
    setBusy(true);
    setError(undefined);
    setMessage(undefined);
    try {
      const response = await fetch(pendingAction.path, {
        method: "POST",
        headers: pendingAction.body ? { "content-type": "application/json" } : undefined,
        body: pendingAction.body ? JSON.stringify(pendingAction.body) : undefined,
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "The action could not be completed.");
        return;
      }
      setPendingAction(undefined);
      setMessage(`${pendingAction.label} completed.`);
      setRemarks("");
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The request failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const selectedDepartment = departments.find((item) => item.id === departmentId);
  const eligibleAuthorities = authorities.filter((item) => item.department_id === departmentId);
  const usesRemarks =
    status === "SUBMITTED" ||
    status === "UNDER_REVIEW" ||
    status === "RESOLUTION_SUBMITTED";

  return (
    <div className="mt-6 grid gap-4">
      {usesRemarks && (
        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          Review remarks
          <textarea
            value={remarks}
            onChange={(event) => setRemarks(event.target.value)}
            placeholder="Add context for the Citizen or Authority"
            className="min-h-24 rounded-xl border border-slate-200 p-3 font-normal focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
          {(status === "SUBMITTED" || status === "UNDER_REVIEW") && (
            <span className="text-xs font-normal text-slate-500">A review note is required for verification; rejection requires at least 10 characters.</span>
          )}
          {status === "RESOLUTION_SUBMITTED" && (
            <span className="text-xs font-normal text-slate-500">Revision requests require at least 10 characters.</span>
          )}
        </label>
      )}

      {status === "SUBMITTED" && (
        <button
          type="button"
          onClick={() => prepareAction({ label: "Start review", path: `/api/reports/${reportId}/start-review`, tone: "primary" })}
          className="w-fit rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
        >
          Start review
        </button>
      )}
      {(status === "SUBMITTED" || status === "UNDER_REVIEW") && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={remarks.trim().length < 3}
            onClick={() => prepareAction({ label: "Verify report", path: `/api/reports/${reportId}/verify`, body: { remarks: remarks.trim() }, tone: "primary" })}
            className="rounded-xl bg-indigo-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Verify report
          </button>
          <button
            type="button"
            disabled={remarks.trim().length < 10}
            onClick={() => prepareAction({ label: "Reject report", path: `/api/reports/${reportId}/reject`, body: { remarks: remarks.trim() }, tone: "danger" }, 10)}
            className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Reject report
          </button>
        </div>
      )}

      {status === "VERIFIED" && (
        <div className="grid gap-3">
          <p className="text-xs leading-5 text-slate-500">Choose a department and an Authority assigned to it. Eligibility is checked again by the database workflow.</p>
          <label className="grid gap-1.5 text-sm font-semibold text-slate-700">
            Department
            <select
              value={departmentId}
              onChange={(event) => { setDepartmentId(event.target.value); setAuthorityId(""); }}
              disabled={Boolean(assignmentOptionsError)}
              className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm disabled:opacity-60"
            >
              <option value="">Select department</option>
              {departments.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-semibold text-slate-700">
            Eligible Authority
            <select
              value={authorityId}
              onChange={(event) => setAuthorityId(event.target.value)}
              disabled={!departmentId || Boolean(assignmentOptionsError)}
              className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm disabled:opacity-60"
            >
              <option value="">Select Authority</option>
              {eligibleAuthorities.map((item) => <option value={item.id} key={item.id}>{item.full_name || "Unnamed Authority"}</option>)}
            </select>
          </label>
          {assignmentOptionsError && <p role="alert" className="text-xs text-red-700">{assignmentOptionsError}</p>}
          {!assignmentOptionsError && departmentId && !eligibleAuthorities.length && (
            <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
              No Authority is currently assigned to {selectedDepartment?.name ?? "this department"}.
            </p>
          )}
          {!assignmentOptionsError && !departments.length && (
            <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">No departments are configured yet.</p>
          )}
          <button
            type="button"
            disabled={!authorityId || !departmentId || Boolean(assignmentOptionsError)}
            onClick={() => prepareAction({
              label: "Assign report",
              path: `/api/reports/${reportId}/assign`,
              body: { authorityId, departmentId, remarks: remarks.trim() },
              tone: "primary",
            })}
            className="w-fit rounded-xl bg-indigo-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Assign report
          </button>
        </div>
      )}

      {status === "REOPEN_REQUESTED" && (
        <>
          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            Decision remarks
            <textarea value={remarks} onChange={(event) => setRemarks(event.target.value)} className="min-h-20 rounded-xl border border-slate-200 p-3 font-normal" />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={remarks.trim().length < 3} onClick={() => prepareAction({ label: "Approve reopening", path: `/api/reports/${reportId}/approve-reopening`, body: { remarks: remarks.trim() }, tone: "primary" })} className="rounded-xl bg-indigo-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-45">Approve reopening</button>
            <button type="button" disabled={remarks.trim().length < 3} onClick={() => prepareAction({ label: "Reject reopening", path: `/api/reports/${reportId}/reject-reopening`, body: { remarks: remarks.trim() }, tone: "danger" })} className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-700 disabled:opacity-45">Reject reopening</button>
          </div>
        </>
      )}

      {status === "RESOLUTION_SUBMITTED" && resolutionId && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => prepareAction({ label: "Approve resolution", path: `/api/resolutions/${resolutionId}/approve`, tone: "success" })} className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">Approve resolution</button>
          <button type="button" disabled={remarks.trim().length < 10} onClick={() => prepareAction({ label: "Request revision", path: `/api/resolutions/${resolutionId}/revision`, body: { remarks: remarks.trim() }, tone: "danger" }, 10)} className="rounded-xl border border-amber-300 px-4 py-2.5 text-sm font-bold text-amber-800 hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-45">Request revision</button>
        </div>
      )}

      {message && <p role="status" className="text-sm font-semibold text-emerald-700">{message}</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      {pendingAction && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setPendingAction(undefined); }}>
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="admin-action-title"
            aria-describedby="admin-action-description"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onKeyDown={(event) => {
              if (event.key === "Escape" && !busy) setPendingAction(undefined);
              if (event.key === "Tab") {
                const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
                const first = buttons[0];
                const last = buttons[buttons.length - 1];
                if (event.shiftKey && event.target === first) {
                  event.preventDefault();
                  last?.focus();
                } else if (!event.shiftKey && event.target === last) {
                  event.preventDefault();
                  first?.focus();
                }
              }
            }}
          >
            <h2 id="admin-action-title" className="text-lg font-bold text-slate-950">Confirm {pendingAction.label.toLowerCase()}</h2>
            <p id="admin-action-description" className="mt-2 text-sm leading-6 text-slate-600">
              This action will apply the report workflow transition and notify the relevant user where configured.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" autoFocus disabled={busy} onClick={() => setPendingAction(undefined)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 disabled:opacity-50">Cancel</button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void confirmAction()}
                className={`rounded-xl px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50 ${pendingAction.tone === "danger" ? "bg-red-700 hover:bg-red-800" : pendingAction.tone === "success" ? "bg-emerald-700 hover:bg-emerald-800" : "bg-indigo-700 hover:bg-indigo-800"}`}
              >
                {busy ? "Working…" : "Confirm"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
