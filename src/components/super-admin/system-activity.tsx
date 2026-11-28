"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

type ActivityItem = { id: string; action: string; actor: string | null; target: string | null; entity: string; created_at: string };

export function SystemActivity() {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError(undefined);
      try {
        const response = await fetch("/api/super-admin/activity", { signal: controller.signal });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "System activity could not be loaded.");
        setItems(payload.data);
      } catch (requestError) {
        if (!controller.signal.aborted) setError(requestError instanceof Error ? requestError.message : "System activity could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [retry]);

  return (
    <section className="surface mt-7 overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="font-bold text-slate-950">Recent system activity</h2><p className="mt-1 text-xs text-slate-500">Read-only audit events and Admin appointment history.</p></div><button type="button" aria-label="Refresh activity" onClick={() => setRetry((value) => value + 1)} className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"><RefreshCw className="size-4" /></button></div>
      {error ? <p role="alert" className="m-5 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p> : loading ? (
        <div role="status" aria-label="Loading activity" className="space-y-3 p-5">{Array.from({ length: 6 }, (_, index) => <div key={index} className="h-12 animate-pulse rounded-lg bg-slate-100" />)}</div>
      ) : items.length ? (
        <ol className="divide-y divide-slate-100">
          {items.map((item) => <li key={item.id} className="grid gap-1 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_180px] sm:items-center"><div><p className="text-sm font-bold text-slate-900">{item.action.replaceAll("_", " ")}</p><p className="mt-1 text-xs text-slate-500">{item.entity}{item.target ? ` · ${item.target}` : ""}{item.actor ? ` · by ${item.actor}` : ""}</p></div><time dateTime={item.created_at} className="text-xs text-slate-500">{item.created_at.slice(0, 16).replace("T", " ")}</time></li>)}
        </ol>
      ) : <p className="px-6 py-14 text-center text-sm text-slate-500">No recorded system activity yet.</p>}
    </section>
  );
}
