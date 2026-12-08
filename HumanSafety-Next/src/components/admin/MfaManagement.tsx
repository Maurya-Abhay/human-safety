"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  LoaderCircle,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

type SessionData = { mfaEnabled: boolean; mfaRequired: boolean };

export function MfaManagement() {
  const [data, setData] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/v1/auth/admin/session", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.error?.message ?? "Unable to load MFA status.");
        if (active) {
          setData({
            mfaEnabled: Boolean(result.data?.mfaEnabled),
            mfaRequired: Boolean(result.data?.mfaRequired),
          });
        }
      })
      .catch((reason) => {
        if (active) setError(reason instanceof Error ? reason.message : "Unable to load MFA status.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function disable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/v1/auth/mfa/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: String(form.get("password") ?? ""),
          code: String(form.get("code") ?? "") || undefined,
          reason: String(form.get("reason") ?? ""),
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error?.message ?? "MFA could not be disabled.");
      setData({ mfaEnabled: false, mfaRequired: false });
      setMessage("MFA has been disabled for your account. You can re-enable it anytime.");
      formElement.reset();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "MFA could not be disabled.");
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-teal-400";

  const statusText = !data
    ? ""
    : data.mfaEnabled
    ? "Enabled and required for sign-in"
    : data.mfaRequired
    ? "Setup required"
    : "Disabled";

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-teal-500/20 bg-teal-500/10 text-teal-700 dark:text-teal-300">
          <ShieldCheck className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Multi-factor authentication
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
            Manage authenticator protection for your staff account. Disabling MFA requires your password, a 6-digit code, and a reason.
          </p>
        </div>
      </div>

      {loading && (
        <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
          <LoaderCircle className="h-4 w-4 animate-spin text-teal-600 dark:text-teal-400" />
          Loading security status…
        </p>
      )}

      {!loading && data && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 transition duration-150 dark:border-slate-800 dark:bg-slate-950/60">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Authenticator status
            </p>
            <p className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-slate-100 sm:text-sm">
              {statusText}
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
              data.mfaEnabled
                ? "border border-teal-500/25 bg-teal-500/10 text-teal-700 dark:border-teal-400/25 dark:bg-teal-400/10 dark:text-teal-300"
                : "border border-amber-500/25 bg-amber-500/10 text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300"
            }`}
          >
            {data.mfaEnabled ? (
              <ShieldCheck className="h-3.5 w-3.5" />
            ) : (
              <ShieldAlert className="h-3.5 w-3.5" />
            )}
            {data.mfaEnabled ? "Protected" : "Not enabled"}
          </span>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300 sm:text-sm"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      {message && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-lg border border-teal-500/25 bg-teal-500/10 px-3 py-2 text-xs font-medium text-teal-800 dark:text-teal-200 sm:text-sm"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
          <span>{message}</span>
        </p>
      )}

      {!loading && data && !data.mfaEnabled && (
        <div>
          <Link
            href="/admin-mfa?mode=setup"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-teal-600 px-4 text-xs font-semibold text-white transition hover:bg-teal-700 sm:text-sm"
          >
            <KeyRound className="h-4 w-4" />
            Enable MFA
          </Link>
        </div>
      )}

      {!loading && data?.mfaEnabled && (
        <form
          onSubmit={disable}
          className="grid gap-3.5 border-t border-slate-200/80 pt-4 dark:border-slate-800/80 md:grid-cols-2"
        >
          <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
            <span>Current password</span>
            <input
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className={inputClass}
            />
          </label>

          <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
            <span>Authenticator code</span>
            <input
              name="code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              placeholder="6-digit code"
              className={inputClass}
            />
          </label>

          <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 md:col-span-2 sm:text-sm">
            <span>Reason for disabling MFA</span>
            <textarea
              name="reason"
              minLength={5}
              maxLength={500}
              required
              rows={2}
              placeholder="Provide a reason (min 5 characters)..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-teal-400"
            />
          </label>

          <div className="md:col-span-2">
            <button
              disabled={busy}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 text-xs font-semibold text-rose-700 transition hover:bg-rose-500/15 disabled:opacity-50 dark:border-rose-400/30 dark:text-rose-300 dark:hover:bg-rose-500/20 sm:text-sm"
            >
              {busy && <LoaderCircle className="h-4 w-4 animate-spin" />}
              Disable MFA
            </button>
          </div>
        </form>
      )}
    </div>
  );
}