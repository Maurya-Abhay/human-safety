"use client";

import { useEffect, useState } from "react";
import { Laptop, LoaderCircle, LogOut, RefreshCw, Smartphone } from "lucide-react";

type ActiveSession = {
  id: string;
  userAgent: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  current: boolean;
};

function sessionLabel(userAgent: string) {
  if (/iphone|ipad|ipod/i.test(userAgent)) return { name: "Apple device", Icon: Smartphone };
  if (/android/i.test(userAgent)) return { name: "Android device", Icon: Smartphone };
  const browser = /edg\//i.test(userAgent)
    ? "Microsoft Edge"
    : /firefox\//i.test(userAgent)
      ? "Firefox"
      : /chrome\//i.test(userAgent)
        ? "Chrome"
        : /safari\//i.test(userAgent)
          ? "Safari"
          : "Web browser";
  const device = /macintosh|mac os/i.test(userAgent)
    ? "Mac"
    : /windows/i.test(userAgent)
      ? "Windows PC"
      : /linux/i.test(userAgent)
        ? "Linux computer"
        : "computer";
  return { name: `${browser} on ${device}`, Icon: Laptop };
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleString();
}

export function AdminSessionsManager() {
  const [items, setItems] = useState<ActiveSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/admin/profile/sessions", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.error?.message ?? "Could not load active sessions.");
        return result.data.items as ActiveSession[];
      })
      .then((sessions) => {
        if (active) {
          setItems(sessions);
          setError("");
        }
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load active sessions.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refresh]);

  async function revoke(url: string, method: "POST" | "DELETE", key: string, message: string) {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      const response = await fetch(url, { method, headers: { "Content-Type": "application/json" } });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error?.message ?? "Could not sign out the session.");
      setNotice(message);
      setRefresh((value) => value + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sign out the session.");
    } finally {
      setBusy("");
    }
  }

  const otherSessions = items.filter((session) => !session.current);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Active sessions</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
            Review sign-ins and end sessions you no longer recognize.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setLoading(true);
            setRefresh((value) => value + 1);
          }}
          disabled={loading}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-teal-500/40 hover:text-teal-700 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-400/40 dark:hover:text-teal-300"
        >
          {loading ? (
            <LoaderCircle className="h-3.5 w-3.5 animate-spin text-teal-600 dark:text-teal-400" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
          )}
          Refresh
        </button>
      </div>

      <p className="rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
        Sessions represent individual sign-ins. Ending a session revokes access immediately; your current session cannot be signed out here.
      </p>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300 sm:text-sm"
        >
          {error}
        </p>
      )}

      {notice && (
        <p
          role="status"
          className="rounded-lg border border-teal-500/25 bg-teal-500/10 px-3 py-2 text-xs font-medium text-teal-800 dark:text-teal-200 sm:text-sm"
        >
          {notice}
        </p>
      )}

      {loading && (
        <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
          <LoaderCircle className="h-4 w-4 animate-spin text-teal-600 dark:text-teal-400" />
          Loading active sessions…
        </p>
      )}

      {!loading && !error && items.length === 0 && (
        <p className="text-xs text-slate-500 dark:text-slate-400 sm:text-sm">No active sessions found.</p>
      )}

      {!loading && items.length > 0 && (
        <ul className="divide-y divide-slate-200/80 overflow-hidden rounded-xl border border-slate-200/90 bg-white dark:divide-slate-800/80 dark:border-slate-800 dark:bg-slate-950/40">
          {items.map((session) => {
            const { name, Icon } = sessionLabel(session.userAgent);
            return (
              <li
                key={session.id}
                className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3 transition-colors hover:bg-teal-500/[0.03] dark:hover:bg-teal-400/[0.04]"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50 text-teal-700 dark:border-slate-800 dark:bg-slate-900 dark:text-teal-300">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 sm:text-sm">
                        {name}
                      </p>
                      {session.current && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-teal-500/25 bg-teal-500/10 px-2 py-0.5 text-[10px] font-semibold text-teal-700 dark:text-teal-300">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal-500" />
                          Current
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Signed in {formatDate(session.createdAt)} · Last active {formatDate(session.lastSeenAt)}
                    </p>
                  </div>
                </div>

                {!session.current && (
                  <button
                    type="button"
                    disabled={busy !== ""}
                    onClick={() =>
                      void revoke(
                        `/api/v1/admin/profile/sessions/${encodeURIComponent(session.id)}`,
                        "DELETE",
                        session.id,
                        "Session signed out."
                      )
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-700 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-rose-400/40 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                  >
                    {busy === session.id ? (
                      <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <LogOut className="h-3.5 w-3.5" />
                    )}
                    Sign out
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!loading && otherSessions.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-3.5 dark:border-slate-800/80">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Your current session stays active.
          </span>
          <button
            type="button"
            disabled={busy !== ""}
            onClick={() =>
              void revoke(
                "/api/v1/admin/profile/sessions",
                "POST",
                "others",
                "All other active sessions were signed out."
              )
            }
            className="inline-flex h-8 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 transition hover:border-teal-500/40 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {busy === "others" ? (
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LogOut className="h-3.5 w-3.5" />
            )}
            Sign out all other sessions
          </button>
        </div>
      )}
    </div>
  );
}