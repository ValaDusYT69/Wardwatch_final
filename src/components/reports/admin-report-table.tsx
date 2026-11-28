"use client";

import Link from "next/link";
import { Filter, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { PRIORITIES, REPORT_STATUSES } from "@/types/workflow";

type ReportRow = {
  id: string;
  reference_number: string;
  title: string;
  status: string;
  priority: string;
  created_at: string;
  category: { name: string } | { name: string }[] | null;
  ward: { name: string } | { name: string }[] | null;
};

type Lookup = { id: string; name: string };
type SortColumn = "created_at" | "reference_number" | "title" | "status" | "priority";

export function AdminReportTable({ categories, wards }: { categories: Lookup[]; wards: Lookup[] }) {
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [wardId, setWardId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState<SortColumn>("created_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError(undefined);
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        sortBy,
        sortOrder,
      });
      if (query.trim()) params.set("search", query.trim());
      if (status) params.set("status", status);
      if (priority) params.set("priority", priority);
      if (categoryId) params.set("categoryId", categoryId);
      if (wardId) params.set("wardId", wardId);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);

      try {
        const response = await fetch(`/api/admin/reports?${params}`, { signal: controller.signal });
        const result = await response.json();
        if (!response.ok) {
          setError(result.error ?? "Reports could not be loaded.");
          return;
        }
        setRows(result.data.rows);
        setTotal(result.data.total);
      } catch (fetchError) {
        if (!controller.signal.aborted) {
          setError(fetchError instanceof Error ? fetchError.message : "Reports could not be loaded.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, query.trim() ? 250 : 0);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [page, pageSize, query, status, priority, categoryId, wardId, dateFrom, dateTo, sortBy, sortOrder, retry]);

  function resetPage() {
    setPage(1);
  }

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section className="surface overflow-hidden rounded-2xl">
      <div className="grid gap-3 border-b border-slate-100 p-5 lg:grid-cols-4">
        <label className="relative lg:col-span-2">
          <span className="sr-only">Search by reference number or title</span>
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input value={query} onChange={(event) => { setQuery(event.target.value); resetPage(); }} placeholder="Search reference number or title" className="h-11 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
        </label>
        <label>
          <span className="sr-only">Filter by status</span>
          <select value={status} onChange={(event) => { setStatus(event.target.value); resetPage(); }} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700">
            <option value="">All statuses</option>
            {REPORT_STATUSES.map((item) => <option value={item} key={item}>{item.replaceAll("_", " ")}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Filter by priority</span>
          <select value={priority} onChange={(event) => { setPriority(event.target.value); resetPage(); }} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700">
            <option value="">All priorities</option>
            {PRIORITIES.map((item) => <option value={item} key={item}>{item}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Filter by category</span>
          <select value={categoryId} onChange={(event) => { setCategoryId(event.target.value); resetPage(); }} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700">
            <option value="">All categories</option>
            {categories.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Filter by ward</span>
          <select value={wardId} onChange={(event) => { setWardId(event.target.value); resetPage(); }} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700">
            <option value="">All wards</option>
            {wards.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Submitted from</span>
          <input type="date" value={dateFrom} max={dateTo || undefined} onChange={(event) => { setDateFrom(event.target.value); resetPage(); }} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-700" />
        </label>
        <label>
          <span className="sr-only">Submitted through</span>
          <input type="date" value={dateTo} min={dateFrom || undefined} onChange={(event) => { setDateTo(event.target.value); resetPage(); }} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-700" />
        </label>
        <label>
          <span className="sr-only">Sort reports by</span>
          <select value={sortBy} onChange={(event) => { setSortBy(event.target.value as SortColumn); resetPage(); }} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700">
            <option value="created_at">Sort: submission date</option>
            <option value="reference_number">Sort: reference</option>
            <option value="title">Sort: title</option>
            <option value="status">Sort: status</option>
            <option value="priority">Sort: priority</option>
          </select>
        </label>
        <label>
          <span className="sr-only">Sort direction</span>
          <select value={sortOrder} onChange={(event) => { setSortOrder(event.target.value as "asc" | "desc"); resetPage(); }} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700">
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
        <p className="text-sm text-slate-600" aria-live="polite">
          {loading ? "Loading reports…" : `${total.toLocaleString()} ${total === 1 ? "report" : "reports"} · Page ${page} of ${pageCount}`}
        </p>
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-500">
          Rows per page
          <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); resetPage(); }} className="rounded-lg border border-slate-200 px-2 py-1 text-sm text-slate-700">
            {[10, 20, 50].map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
      </div>

      {error ? (
        <div className="px-5 py-12 text-center">
          <p role="alert" className="text-sm text-red-700">{error}</p>
          <button type="button" onClick={() => setRetry((value) => value + 1)} className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Retry</button>
        </div>
      ) : loading ? (
        <div role="status" aria-label="Loading reports" className="space-y-3 p-5">
          {Array.from({ length: 5 }, (_, index) => <div key={index} className="h-12 animate-pulse rounded-lg bg-slate-100" />)}
        </div>
      ) : rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr><th className="px-5 py-3">Report</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Priority</th><th className="px-5 py-3">Submitted</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((report) => {
                const category = Array.isArray(report.category) ? report.category[0] : report.category;
                const ward = Array.isArray(report.ward) ? report.ward[0] : report.ward;
                return (
                  <tr className="hover:bg-slate-50" key={report.id}>
                    <td className="px-5 py-4"><Link className="font-bold text-slate-950 hover:text-indigo-700" href={`/admin/reports/${report.id}`}>{report.title}</Link><p className="mt-1 text-xs text-slate-500">{report.reference_number} · {ward?.name ?? "Ward unavailable"}</p></td>
                    <td className="px-4 py-4 text-slate-600">{category?.name ?? "-"}</td>
                    <td className="px-4 py-4"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{report.status.replaceAll("_", " ")}</span></td>
                    <td className="px-4 py-4"><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">{report.priority}</span></td>
                    <td className="px-5 py-4 text-slate-500">{new Date(report.created_at).toLocaleDateString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="px-5 py-16 text-center">
          <Filter className="mx-auto size-7 text-slate-400" />
          <p className="mt-3 font-bold text-slate-900">No matching reports</p>
          <p className="mt-2 text-sm text-slate-500">Adjust your search or filters to broaden the results.</p>
        </div>
      )}
      {!error && pageCount > 1 && (
        <nav aria-label="Report pages" className="flex items-center justify-between border-t border-slate-100 px-5 py-4">
          <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
          <span className="text-sm text-slate-500">Page {page} of {pageCount}</span>
          <button type="button" disabled={page >= pageCount || loading} onClick={() => setPage((value) => Math.min(pageCount, value + 1))} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40">Next</button>
        </nav>
      )}
    </section>
  );
}
