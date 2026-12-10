"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, Check, CheckCheck, LoaderCircle, Sparkles } from "lucide-react";

type InboxItem = {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
};

export function AdminNotificationCenter() {
  const [items, setItems] = useState<InboxItem[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);

  const unread = items.filter((item) => !item.read).length;

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await fetch("/api/v1/admin/notifications/inbox", { cache: "no-store" });
        const result = await response.json();
        if (!response.ok || !result?.success) {
          throw new Error(result?.error?.message ?? "Could not load announcements.");
        }
        if (active) {
          setItems(result.data.items as InboxItem[]);
          setError("");
        }
      } catch (caught) {
        if (active) {
          setError(caught instanceof Error ? caught.message : "Could not load announcements.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    const timer = window.setInterval(() => {
      void load();
    }, 60_000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !panelRef.current?.contains(event.target)) {
        setOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function markRead(id: string) {
    setError("");
    setMarkingId(id);
    try {
      const response = await fetch("/api/v1/admin/notifications/inbox", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const result = await response.json();
      if (!response.ok || !result?.success) {
        throw new Error(result?.error?.message ?? "Could not update announcement.");
      }
      setItems((current) =>
        current.map((item) => (item.id === id ? { ...item, read: true } : item))
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update announcement.");
    } finally {
      setMarkingId(null);
    }
  }

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={`Staff announcements${unread ? `, ${unread} unread` : ""}`}
        aria-expanded={open}
        className={`relative inline-flex h-9 w-9 items-center justify-center rounded-lg border transition duration-150 ${
          open
            ? "border-teal-500/50 bg-teal-500/10 text-teal-700 dark:border-teal-400/50 dark:text-teal-300"
            : "border-slate-200 bg-white text-slate-600 hover:border-teal-500/40 hover:bg-slate-50 hover:text-teal-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-teal-400/40 dark:hover:bg-slate-800/80 dark:hover:text-teal-300"
        }`}
      >
        <Bell size={16} />
        {unread > 0 && (
          <>
            <span className="absolute -right-1 -top-1 inline-flex h-4 w-4 animate-ping rounded-full bg-teal-400/60" />
            <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-teal-600 px-1 text-center text-[10px] font-bold leading-4 text-white shadow-2xs dark:bg-teal-500">
              {unread > 9 ? "9+" : unread}
            </span>
          </>
        )}
      </button>

      {open && (
        <section
          aria-label="Staff announcements"
          className="absolute right-0 top-11 z-50 w-[min(92vw,380px)] overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl backdrop-blur-xs transition duration-200 animate-in fade-in dark:border-slate-800/90 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800/80 dark:bg-slate-950/50">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Staff announcements
              </h2>
            </div>

            {unread > 0 ? (
              <span className="rounded-full border border-teal-500/25 bg-teal-500/10 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-teal-700 dark:text-teal-300">
                {unread} unread
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                <CheckCheck className="h-3 w-3 text-teal-600 dark:text-teal-400" />
                All caught up
              </span>
            )}
          </div>

          <div className="p-2.5">
            {error && (
              <p
                role="alert"
                className="mb-2 rounded-lg border border-rose-500/25 bg-rose-500/10 px-2.5 py-2 text-xs font-medium text-rose-700 dark:text-rose-300"
              >
                {error}
              </p>
            )}

            {loading ? (
              <p className="flex items-center gap-2 px-2 py-4 text-xs text-slate-500 dark:text-slate-400">
                <LoaderCircle size={15} className="animate-spin text-teal-600 dark:text-teal-400" />
                Loading announcements…
              </p>
            ) : items.length === 0 ? (
              <p className="px-2 py-5 text-center text-xs text-slate-500 dark:text-slate-400">
                No announcements yet.
              </p>
            ) : (
              <ul className="max-h-[min(65vh,420px)] space-y-2 overflow-y-auto pr-0.5">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className={`group rounded-xl border p-3 transition-all duration-150 ${
                      item.read
                        ? "border-slate-200/70 bg-slate-50/60 dark:border-slate-800/80 dark:bg-slate-950/40"
                        : "border-teal-500/30 bg-teal-500/[0.06] shadow-2xs dark:border-teal-400/30 dark:bg-teal-400/[0.07]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-2">
                        {!item.read && (
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600 dark:bg-teal-400" />
                        )}
                        <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 sm:text-sm">
                          {item.title}
                        </h3>
                      </div>

                      {!item.read && (
                        <button
                          type="button"
                          disabled={markingId === item.id}
                          onClick={() => void markRead(item.id)}
                          className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-teal-500/25 bg-white px-2 text-[11px] font-semibold text-teal-700 transition hover:bg-teal-500/10 disabled:opacity-50 dark:border-teal-400/25 dark:bg-slate-900 dark:text-teal-300 dark:hover:bg-teal-400/15"
                        >
                          {markingId === item.id ? (
                            <LoaderCircle size={12} className="animate-spin" />
                          ) : (
                            <Check size={12} />
                          )}
                          Read
                        </button>
                      )}
                    </div>

                    <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {item.body}
                    </p>

                    <time className="mt-2 block font-mono text-[10px] text-slate-500 dark:text-slate-400">
                      {new Date(item.createdAt).toLocaleString()}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  );
}