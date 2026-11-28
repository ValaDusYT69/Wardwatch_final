import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { NotificationActions } from "@/components/notifications/notification-actions";

export default function Notifications() {
  return (
    <Suspense fallback={<NotificationsLoading />}>
      <NotificationsContent />
    </Suspense>
  );
}

async function NotificationsContent() {
  await connection();
  const p=await requireRole("CITIZEN");
  const db=await createClient();
  const {data:rows}=await db.from("notifications").select("*").eq("recipient_id",p.id).order("created_at",{ascending:false});
  const data=rows??[];
  return (
    <main className="px-5 py-7 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-semibold text-slate-500">Account activity</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Notifications</h1></div>
        <NotificationActions/>
      </div>
      <section className="mt-7 grid max-w-3xl gap-3">
        {data.map((notification) => (
          <article className={`surface rounded-2xl p-5 ${notification.read_at ? "opacity-75" : "border-indigo-200"}`} key={notification.id}>
            {notification.href ? <Link href={notification.href} className="font-bold text-indigo-700 hover:text-indigo-900">{notification.title}</Link> : <b className="text-slate-900">{notification.title}</b>}
            <p className="mt-2 text-sm leading-6 text-slate-600">{notification.body}</p>
            <p className="mt-3 text-xs text-slate-400">{new Date(notification.created_at).toLocaleString()} {notification.read_at ? "· Read" : "· Unread"}</p>
          </article>
        ))}
        {!data.length && <div className="surface rounded-2xl px-6 py-16 text-center"><p className="font-bold text-slate-950">You have no notifications</p><p className="mt-2 text-sm text-slate-500">Report updates will appear here.</p></div>}
      </section>
    </main>
  );
}

function NotificationsLoading() {
  return (
    <main aria-busy="true" aria-label="Loading notifications" className="px-5 py-7 sm:px-8">
      <span className="sr-only">Loading notifications</span>
      <div className="h-9 w-52 animate-pulse rounded bg-slate-200" />
      <section className="mt-7 grid max-w-3xl gap-3" aria-hidden="true">
        {[1, 2, 3].map((item) => (
          <div className="surface space-y-3 rounded-2xl p-5" key={item}>
            <div className="h-4 w-48 animate-pulse rounded bg-slate-200" />
            <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
            <div className="h-3 w-32 animate-pulse rounded bg-slate-100" />
          </div>
        ))}
      </section>
    </main>
  );
}
