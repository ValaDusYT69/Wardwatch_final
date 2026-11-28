"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { LoaderCircle, MessageSquare, Send } from "lucide-react";

type ReportMessage = {
  id: string;
  report_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: "CITIZEN" | "ADMIN" | "AUTHORITY" | "SUPER_ADMIN";
  body: string;
  created_at: string;
};

export function ReportConversation({
  reportId,
  currentUserId,
}: {
  reportId: string;
  currentUserId: string;
}) {
  const [messages, setMessages] = useState<ReportMessage[]>([]);
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function loadMessages() {
      setLoading(true);
      setError(undefined);
      try {
        const response = await fetch(`/api/reports/${reportId}/messages`, {
          signal: controller.signal,
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Conversation could not be loaded.");
        setMessages(payload.data);
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(requestError instanceof Error ? requestError.message : "Conversation could not be loaded.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadMessages();
    return () => controller.abort();
  }, [reportId, retry]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = body.trim();
    if (!message || sending) return;
    setSending(true);
    setError(undefined);
    try {
      const response = await fetch(`/api/reports/${reportId}/messages`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: message }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Message could not be sent.");
      setMessages((current) => [...current, payload.data]);
      setBody("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Message could not be sent.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="surface rounded-2xl p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
          <MessageSquare className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-bold text-slate-950">Report conversation</h2>
          <p className="text-sm text-slate-500">Messages are visible only to this report’s participants.</p>
        </div>
      </div>

      <div aria-live="polite" className="mt-5 max-h-[28rem] space-y-3 overflow-y-auto">
        {loading ? (
          <p role="status" className="py-6 text-center text-sm text-slate-500">Loading conversation…</p>
        ) : error && messages.length === 0 ? (
          <div className="py-6 text-center">
            <p role="alert" className="text-sm text-red-700">{error}</p>
            <button type="button" onClick={() => setRetry((value) => value + 1)} className="mt-3 text-sm font-semibold text-indigo-700">Retry</button>
          </div>
        ) : messages.length ? (
          messages.map((message) => {
            const ownMessage = message.sender_id === currentUserId;
            const senderRole = message.sender_role === "SUPER_ADMIN" || message.sender_role === "ADMIN"
              ? "Administration"
              : message.sender_role === "AUTHORITY" ? "Assigned Authority" : "Citizen";
            return (
              <article
                key={message.id}
                className={`max-w-[92%] rounded-2xl px-4 py-3 ${ownMessage ? "ml-auto bg-indigo-600 text-white" : "bg-slate-50 text-slate-800"}`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <p className="text-sm font-bold">{ownMessage ? "You" : message.sender_name}</p>
                  <p className={`text-xs ${ownMessage ? "text-indigo-100" : "text-slate-500"}`}>
                    {senderRole} · {new Date(message.created_at).toLocaleString()}
                  </p>
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">{message.body}</p>
              </article>
            );
          })
        ) : (
          <p className="py-6 text-center text-sm text-slate-500">No messages yet. Send a message to begin the conversation.</p>
        )}
      </div>

      {error && messages.length > 0 && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      <form onSubmit={sendMessage} className="mt-5 border-t border-slate-100 pt-4">
        <label htmlFor={`report-message-${reportId}`} className="sr-only">Write a report message</label>
        <textarea
          id={`report-message-${reportId}`}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={4000}
          rows={3}
          placeholder="Write a message for the report participants…"
          className="w-full resize-y rounded-xl border border-slate-200 p-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-400">{body.length}/4000</span>
          <button type="submit" disabled={sending || !body.trim()} className="primary-button disabled:cursor-not-allowed disabled:opacity-50">
            {sending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
            Send message
          </button>
        </div>
      </form>
    </section>
  );
}
