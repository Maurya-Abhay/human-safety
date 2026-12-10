
"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";

const inputClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-blue-300 focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-blue-400";

export default function AdminFirstLoginPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    const currentPassword = String(form.get("currentPassword") ?? "");
    const newPassword = String(form.get("newPassword") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    if (currentPassword === newPassword) {
      setError("Your new password must be different from your temporary password.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      const response = await fetch(
        "/api/v1/auth/admin/password/first-change",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            currentPassword,
            newPassword,
            confirmPassword,
          }),
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        setError(
          result?.error?.message ?? "The password could not be changed."
        );
        return;
      }

      setComplete(true);
    } catch {
      setError("Network error. Your password change could not be confirmed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#f4f7ff] px-4 py-8 text-slate-900 dark:bg-[#070d19] dark:text-white sm:px-6">

      {/* Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -left-40 -top-40 h-96 w-96 rounded-full bg-blue-500/15 blur-[100px]" />
        <div className="absolute -bottom-40 -right-32 h-96 w-96 rounded-full bg-indigo-500/15 blur-[100px]" />

        <div
          className="absolute inset-0 opacity-40 dark:opacity-10"
          style={{
            backgroundImage:
              "linear-gradient(rgba(100,116,139,.12) 1px,transparent 1px),linear-gradient(90deg,rgba(100,116,139,.12) 1px,transparent 1px)",
            backgroundSize: "38px 38px",
          }}
        />
      </div>

      <section className="relative w-full max-w-[420px] overflow-hidden rounded-3xl border border-white bg-white/95 shadow-[0_25px_80px_-25px_rgba(30,64,175,.22)] backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/95">

        {/* Top accent */}
        <div className="h-1 w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-cyan-400" />

        <div className="p-5 sm:p-7">

          {/* Header */}
          <div className="flex items-center justify-between gap-3">

            <Link
              href="/admin-login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to sign in
            </Link>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300">
              <ShieldCheck className="h-3 w-3" />
              FIRST SIGN-IN
            </span>

          </div>

          {/* Icon */}
          <div className="mt-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-lg shadow-blue-600/20">
            <LockKeyhole className="h-6 w-6" />
          </div>

          {/* Heading */}
          <div className="mt-4">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white">
              Secure your account
            </h1>

            <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
              Create a new password before accessing your HumanSafety admin
              dashboard.
            </p>
          </div>

          {/* Security note */}
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-blue-100 bg-blue-50/80 p-3 dark:border-blue-900/60 dark:bg-blue-950/30">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />

            <p className="text-xs leading-5 text-blue-900 dark:text-blue-200">
              Use at least 12 characters. You will sign in again before
              completing multi-factor authentication (MFA) setup.
            </p>
          </div>

          {/* Success */}
          {complete ? (
            <div className="mt-5 space-y-4">

              <div
                role="status"
                className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30"
              >
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />

                <div>
                  <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                    Password updated successfully
                  </p>
                  <p className="mt-1 text-xs leading-5 text-emerald-800 dark:text-emerald-300">
                    Your password has been changed. Sign in again to continue
                    to MFA setup.
                  </p>
                </div>
              </div>

              <Link
                href="/admin-login"
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 text-sm font-bold text-white shadow-lg shadow-blue-700/20 transition hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <LockKeyhole className="h-4 w-4" />
                Continue to sign in
              </Link>

            </div>
          ) : (

            /* Password Form */
            <form onSubmit={submit} className="mt-5 space-y-4">

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-5 text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  {error}
                </div>
              )}

              <fieldset disabled={busy} className="space-y-4">

                {/* Current Password */}
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Temporary password
                  </span>

                  <div className="relative">
                    <input
                      name="currentPassword"
                      type={showCurrent ? "text" : "password"}
                      required
                      minLength={12}
                      maxLength={128}
                      autoComplete="current-password"
                      placeholder="Enter temporary password"
                      className={`${inputClass} pr-11`}
                    />

                    <button
                      type="button"
                      onClick={() => setShowCurrent((value) => !value)}
                      aria-label={showCurrent ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-blue-700 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                    >
                      {showCurrent ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </label>

                {/* New Password */}
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    New password
                  </span>

                  <div className="relative">
                    <input
                      name="newPassword"
                      type={showNew ? "text" : "password"}
                      required
                      minLength={12}
                      maxLength={128}
                      autoComplete="new-password"
                      placeholder="Create a strong password"
                      className={`${inputClass} pr-11`}
                    />

                    <button
                      type="button"
                      onClick={() => setShowNew((value) => !value)}
                      aria-label={showNew ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-blue-700 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                    >
                      {showNew ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-400">
                    Minimum 12 characters · Maximum 128 characters
                  </p>
                </label>

                {/* Confirm Password */}
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Confirm new password
                  </span>

                  <input
                    name="confirmPassword"
                    type="password"
                    required
                    minLength={12}
                    maxLength={128}
                    autoComplete="new-password"
                    placeholder="Re-enter your new password"
                    className={inputClass}
                  />
                </label>

              </fieldset>

              {/* Submit */}
              <button
                type="submit"
                disabled={busy}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-700 px-4 text-sm font-bold text-white shadow-lg shadow-blue-700/20 transition hover:-translate-y-0.5 hover:from-blue-800 hover:to-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60 dark:from-blue-600 dark:to-indigo-600 dark:hover:from-blue-500 dark:hover:to-indigo-500"
              >
                {busy ? (
                  <>
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                    Updating password...
                  </>
                ) : (
                  <>
                    <KeyRound className="h-4 w-4" />
                    Update password
                  </>
                )}
              </button>

            </form>
          )}

          {/* Footer */}
          <div className="mt-6 flex items-center justify-center gap-1.5 border-t border-slate-100 pt-4 text-[10px] font-medium text-slate-400 dark:border-slate-800">
            <ShieldCheck className="h-3.5 w-3.5 text-blue-500" />
            HumanSafety · Secure admin access
          </div>

        </div>
      </section>
    </main>
  );
}
