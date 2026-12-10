"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Clock,
  LoaderCircle,
  Send,
  Sparkles,
  Users,
} from "lucide-react";
import { adminApi, ApiError } from "./resource-types";

type Audience = "all-users" | "organization-members" | "staff";
type Announcement = {
  id: string;
  audience: Audience;
  title: string;
  recipientCount: number;
  status: "sending" | "sent" | "partial";
  createdAt: string;
};

const audienceLabels: Record<Audience, string> = {
  "all-users": "All active users",
  "organization-members": "Active organization operators",
  staff: "Active staff",
};

export function AnnouncementManager() {
  const [audience, setAudience] = useState<Audience>("all-users");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [items, setItems] = useState<Announcement[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const result = await adminApi<{ items: Announcement[] }>("/api/v1/admin/notifications/announcements");
      setItems(result.items);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load announcement history.");
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void adminApi<{ items: Announcement[] }>("/api/v1/admin/notifications/announcements")
      .then((result) => {
        if (active) setItems(result.items);
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load announcement history.");
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await adminApi<{ recipientCount: number }>("/api/v1/admin/notifications/announcements", {
        method: "POST",
        body: JSON.stringify({ audience, title: title.trim(), body: body.trim() }),
      });
      setMessage(`Announcement delivered to ${result.recipientCount.toLocaleString()} recipients.`);
      setTitle("");
      setBody("");
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "The announcement could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  const fieldClass =
    "mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-teal-400";

  return (
    <section className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all duration-200 hover:border-teal-500/40 dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-teal-400/35 sm:p-5">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-teal-500/0 via-teal-500/60 to-teal-500/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

      {/* Header */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 pb-3.5 dark:border-slate-800/80">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-teal-500/20 bg-teal-500/10 text-teal-700 dark:text-teal-300">
            <BellRing size={17} />
          </span>
          <div>
            <div className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              <Sparkles className="h-3 w-3" />
              <span>Broadcast</span>
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Send an in-app announcement
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
              Delivered in-app and to the Admin Console staff inbox. Does not send SMS or email.
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-slate-50/80 px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
          <Users className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
          <span>{audienceLabels[audience]}</span>
        </span>
      </div>

      {/* Compose Form */}
      <form onSubmit={send} className="grid gap-3.5 md:grid-cols-2">
        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
          Audience
          <select
            value={audience}
            onChange={(event) => setAudience(event.target.value as Audience)}
            className={`${fieldClass} min-h-9`}
          >
            {Object.entries(audienceLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
          Title
          <input
            required
            minLength={3}
            maxLength={120}
            value={title}
            placeholder="Short headline..."
            onChange={(event) => setTitle(event.target.value)}
            className={`${fieldClass} min-h-9`}
          />
        </label>

        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 md:col-span-2 sm:text-sm">
          Message
          <textarea
            required
            minLength={5}
            maxLength={500}
            rows={3}
            value={body}
            placeholder="Write the announcement body..."
            onChange={(event) => setBody(event.target.value)}
            className={`${fieldClass} py-2`}
          />
        </label>

        {error && (
          <p
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300 md:col-span-2 sm:text-sm"
          >
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </p>
        )}

        {message && (
          <p
            role="status"
            className="flex items-center gap-2 rounded-lg border border-teal-500/25 bg-teal-500/10 px-3 py-2 text-xs font-medium text-teal-800 animate-in fade-in duration-150 dark:text-teal-200 md:col-span-2 sm:text-sm"
          >
            <CheckCircle2 size={16} className="shrink-0 text-teal-600 dark:text-teal-400" />
            <span>{message}</span>
          </p>
        )}

        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-teal-600 px-4 text-xs font-semibold text-white shadow-2xs transition hover:bg-teal-700 active:scale-[0.99] disabled:opacity-50 sm:text-sm"
          >
            {busy ? <LoaderCircle size={15} className="animate-spin" /> : <Send size={14} />}
            {busy ? "Sending…" : "Send announcement"}
          </button>
        </div>
      </form>

      {/* History */}
      <div className="mt-5 border-t border-slate-200/80 pt-4 dark:border-slate-800/80">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Recent announcements
          </h3>
          {loadingHistory && (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <LoaderCircle size={13} className="animate-spin text-teal-600 dark:text-teal-400" />
              Syncing…
            </span>
          )}
        </div>

        {items.length === 0 ? (
          <p className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400 sm:text-sm">
            No announcements sent yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200/90 dark:border-slate-800">
            <table className="w-full min-w-[580px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="px-3.5 py-2.5">Announcement</th>
                  <th className="px-3.5 py-2.5">Audience</th>
                  <th className="px-3.5 py-2.5">Recipients</th>
                  <th className="px-3.5 py-2.5">Status</th>
                  <th className="px-3.5 py-2.5">Sent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 bg-white dark:divide-slate-800/70 dark:bg-slate-900/50">
                {items.map((item) => {
                  const statusTone =
                    item.status === "sent"
                      ? "border-teal-500/25 bg-teal-500/10 text-teal-700 dark:text-teal-300"
                      : item.status === "sending"
                      ? "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300"
                      : "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300";

                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-teal-500/[0.03] dark:hover:bg-teal-400/[0.04]"
                    >
                      <td className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300">
                        {audienceLabels[item.audience]}
                      </td>
                      <td className="px-3.5 py-2.5 font-medium tabular-nums text-slate-700 dark:text-slate-200">
                        {item.recipientCount.toLocaleString()}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${statusTone}`}
                        >
                          {item.status === "sending" && (
                            <Clock className="h-3 w-3 animate-spin" />
                          )}
                          {item.status}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {new Date(item.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}