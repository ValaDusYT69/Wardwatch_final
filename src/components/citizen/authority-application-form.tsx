"use client";

import { useEffect, useState, type FormEvent } from "react";
import { LoaderCircle, RefreshCw } from "lucide-react";

type Department = { id: string; name: string };
type Ward = { id: string; name: string; code: string };
type Application = {
  id: string;
  organization_name: string;
  designation: string;
  official_email: string;
  contact_phone: string;
  department_id: string;
  approved_department_id: string | null;
  ward_id: string;
  jurisdiction_description: string;
  justification: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "NEEDS_INFORMATION";
  review_notes: string | null;
  created_at: string;
};
type HistoryItem = { id: string; event: string; to_status: string; created_at: string; details: { review_notes?: string | null } };

const emptyValues = {
  organizationName: "",
  designation: "",
  officialEmail: "",
  contactPhone: "",
  departmentId: "",
  wardId: "",
  jurisdictionDescription: "",
  justification: "",
};

function applicationToValues(application: Application) {
  return {
    organizationName: application.organization_name,
    designation: application.designation,
    officialEmail: application.official_email,
    contactPhone: application.contact_phone,
    departmentId: application.department_id,
    wardId: application.ward_id,
    jurisdictionDescription: application.jurisdiction_description,
    justification: application.justification,
  };
}

export function AuthorityApplicationForm() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [wards, setWards] = useState<Ward[]>([]);
  const [application, setApplication] = useState<Application | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [values, setValues] = useState(emptyValues);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const [message, setMessage] = useState<string>();
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError(undefined);
      try {
        const response = await fetch("/api/authority-applications/me", { signal: controller.signal });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Application information could not be loaded.");
        setDepartments(payload.data.departments);
        setWards(payload.data.wards);
        setApplication(payload.data.application);
        setHistory(payload.data.history);
        setValues(payload.data.application ? applicationToValues(payload.data.application) : emptyValues);
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(requestError instanceof Error ? requestError.message : "Application information could not be loaded.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [retry]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(undefined);
    setMessage(undefined);
    try {
      const resubmitting = application?.status === "REJECTED" || application?.status === "NEEDS_INFORMATION";
      const response = await fetch("/api/authority-applications/me", {
        method: resubmitting ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...values, ...(resubmitting ? { applicationId: application.id } : {}) }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Application could not be submitted.");
      setApplication(payload.data);
      setMessage(resubmitting ? "Your corrected application was resubmitted." : "Your Authority application was submitted.");
      setRetry((current) => current + 1);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Application could not be submitted.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div role="status" className="surface mt-7 animate-pulse rounded-2xl p-6 text-sm text-slate-500">Loading application details…</div>;
  }
  if (error && !application && !departments.length) {
    return <section className="surface mt-7 rounded-2xl p-6"><p role="alert" className="text-sm text-red-700">{error}</p><button type="button" onClick={() => setRetry((value) => value + 1)} className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold"><RefreshCw className="size-4" />Retry</button></section>;
  }

  const canEdit = !application || application.status === "REJECTED" || application.status === "NEEDS_INFORMATION";
  const statusClass = application?.status === "APPROVED"
    ? "bg-emerald-50 text-emerald-800"
    : application?.status === "PENDING"
      ? "bg-amber-50 text-amber-800"
      : "bg-slate-100 text-slate-700";

  return (
    <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,.7fr)]">
      <section className="surface rounded-2xl p-5 sm:p-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Authority appointment</p>
          <h2 className="mt-2 text-xl font-bold text-slate-950">{application ? "Application status" : "Apply to become an Authority"}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Applications are reviewed by an Administrator. Approval assigns your account to the final department selected during review.</p>
        </div>

        {application && (
          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-bold text-slate-700">Current application</span>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusClass}`}>{application.status.replaceAll("_", " ")}</span>
            </div>
            {application.review_notes && <p className="mt-3 text-sm text-slate-700"><span className="font-semibold">Reviewer remarks:</span> {application.review_notes}</p>}
            {application.approved_department_id && <p className="mt-2 text-sm text-slate-600">Approved department: {departments.find((department) => department.id === application.approved_department_id)?.name ?? "Selected department"}</p>}
          </div>
        )}

        {canEdit ? (
          <form onSubmit={(event) => void submit(event)} className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-semibold text-slate-700">Organization or office<input required minLength={2} maxLength={160} value={values.organizationName} onChange={(event) => setValues({ ...values, organizationName: event.target.value })} className="h-11 rounded-xl border border-slate-200 px-3 font-normal" /></label>
            <label className="grid gap-1.5 text-sm font-semibold text-slate-700">Designation<input required minLength={2} maxLength={120} value={values.designation} onChange={(event) => setValues({ ...values, designation: event.target.value })} className="h-11 rounded-xl border border-slate-200 px-3 font-normal" /></label>
            <label className="grid gap-1.5 text-sm font-semibold text-slate-700">Official email<input required type="email" maxLength={254} value={values.officialEmail} onChange={(event) => setValues({ ...values, officialEmail: event.target.value })} className="h-11 rounded-xl border border-slate-200 px-3 font-normal" /></label>
            <label className="grid gap-1.5 text-sm font-semibold text-slate-700">Contact number<input required type="tel" minLength={5} maxLength={40} value={values.contactPhone} onChange={(event) => setValues({ ...values, contactPhone: event.target.value })} className="h-11 rounded-xl border border-slate-200 px-3 font-normal" /></label>
            <label className="grid gap-1.5 text-sm font-semibold text-slate-700">Requested department<select required value={values.departmentId} onChange={(event) => setValues({ ...values, departmentId: event.target.value })} className="h-11 rounded-xl border border-slate-200 bg-white px-3 font-normal"><option value="">Select a department</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
            <label className="grid gap-1.5 text-sm font-semibold text-slate-700">Ward or jurisdiction<select required value={values.wardId} onChange={(event) => setValues({ ...values, wardId: event.target.value })} className="h-11 rounded-xl border border-slate-200 bg-white px-3 font-normal"><option value="">Select a ward</option>{wards.map((ward) => <option key={ward.id} value={ward.id}>{ward.name} ({ward.code})</option>)}</select></label>
            <label className="grid gap-1.5 text-sm font-semibold text-slate-700 sm:col-span-2">Jurisdiction details<textarea required minLength={10} maxLength={1000} value={values.jurisdictionDescription} onChange={(event) => setValues({ ...values, jurisdictionDescription: event.target.value })} className="min-h-24 rounded-xl border border-slate-200 p-3 font-normal" placeholder="Describe the ward or service area you would support." /></label>
            <label className="grid gap-1.5 text-sm font-semibold text-slate-700 sm:col-span-2">Why are you applying?<textarea required minLength={20} maxLength={3000} value={values.justification} onChange={(event) => setValues({ ...values, justification: event.target.value })} className="min-h-28 rounded-xl border border-slate-200 p-3 font-normal" /></label>
            <div className="sm:col-span-2">
              <button disabled={saving || !departments.length || !wards.length} className="primary-button disabled:cursor-not-allowed disabled:opacity-60">{saving && <LoaderCircle className="size-4 animate-spin" />}{saving ? "Submitting…" : application ? "Resubmit application" : "Submit application"}</button>
            </div>
          </form>
        ) : (
          <p className="mt-5 rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-600">{application?.status === "APPROVED" ? "This application has been approved. Your account is now assigned to the selected Authority department." : "Your application is under review. You can return here to see the decision."}</p>
        )}
        {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="mt-4 text-sm text-emerald-700">{message}</p>}
        {!departments.length && <p className="mt-4 text-sm text-amber-700">No departments are currently configured, so an application cannot be submitted.</p>}
      </section>

      <aside className="surface h-fit rounded-2xl p-5">
        <h2 className="font-bold text-slate-950">Application history</h2>
        {history.length ? (
          <ol className="mt-4 space-y-4">
            {history.map((item) => <li key={item.id} className="border-l-2 border-indigo-100 pl-4">
              <p className="text-sm font-semibold text-slate-800">{item.event.replaceAll("_", " ")}</p>
              <time dateTime={item.created_at} className="mt-1 block text-xs text-slate-500">{item.created_at.slice(0, 16).replace("T", " ")}</time>
              {item.details?.review_notes && <p className="mt-2 text-sm leading-5 text-slate-600">{item.details.review_notes}</p>}
            </li>)}
          </ol>
        ) : <p className="mt-3 text-sm leading-6 text-slate-500">Once submitted, decisions and resubmissions will appear here.</p>}
      </aside>
    </div>
  );
}
