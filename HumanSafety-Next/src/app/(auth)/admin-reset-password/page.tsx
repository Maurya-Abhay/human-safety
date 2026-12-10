
"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import type { FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";

type State = "loading" | "ready" | "success" | "error";

const inputClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-blue-400";

function AdminResetPasswordContent() {
  const token = useSearchParams().get("token") ?? "";

  const [status, setStatus] = useState<State>(token ? "ready" : "error");
  const [error, setError] = useState(
    token ? "" : "This password reset link is missing or invalid."
  );
  const [showPassword, setShowPassword] = useState(false);

  const router = useRouter();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const password = String(form.get("newPassword") ?? "");
    const confirm = String(form.get("confirmPassword") ?? "");

    if (password !== confirm) {
      setError("The passwords do not match.");
      setStatus("ready");
      return;
    }

    setStatus("loading");
    setError("");

    try {
      const response = await fetch(
        "/api/v1/auth/admin/password/reset",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token,
            newPassword: password,
          }),
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.error?.message ?? "Password reset failed."
        );
      }

      setStatus("success");
    } catch (reason) {
      setStatus("ready");
      setError(
        reason instanceof Error
          ? reason.message
          : "Password reset failed."
      );
    }
  }

  return (
    <main className="relative isolate flex min-h-dvh items-center justify-center overflow-hidden bg-slate-50 px-4 py-8 text-slate-900 dark:bg-[#080e1b] dark:text-white">

      {/* Background */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-blue-500/10 blur-[100px]" />
        <div className="absolute -bottom-40 -right-32 h-96 w-96 rounded-full bg-indigo-500/10 blur-[100px]" />

        <div
          className="absolute inset-0 opacity-[0.25] dark:opacity-[0.08]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(100,116,139,.15) 1px, transparent 1px), linear-gradient(90deg, rgba(100,116,139,.15) 1px, transparent 1px)",
            backgroundSize: "38px 38px",
          }}
        />
      </div>

      {/* Main Card */}
      <section className="w-full max-w-[410px] overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_24px_80px_-25px_rgba(30,64,175,0.18)] dark:border-slate-800 dark:bg-[#101a2b] dark:shadow-black/30">

        <div className="h-1 w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-blue-400" />

        <div className="p-5 sm:p-7">

          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
            <Link
              href="/admin-login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to sign in
            </Link>

            <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300">
              Reset password
            </span>
          </div>

          {/* Icon */}
          <div className="mt-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-700 shadow-sm dark:border-blue-900 dark:from-blue-950 dark:to-indigo-950 dark:text-blue-400">
            <LockKeyhole className="h-6 w-6" />
          </div>

          {/* Title */}
          <div className="mt-5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              Set a new password
            </h1>

            <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
              Create a strong password with at least 12 characters.
              Existing sessions will be signed out.
            </p>
          </div>

          {/* Success */}
          {status === "success" ? (
            <div
              role="status"
              className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-5 w-5" />
                Password updated successfully
              </div>

              <p className="mt-2 text-xs leading-5 text-emerald-800/80 dark:text-emerald-200/80">
                Your password has been changed. Sign in using
                your new password to continue.
              </p>

              <button
                type="button"
                onClick={() => router.replace("/admin-login")}
                className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-600 px-4 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:-translate-y-0.5 hover:from-blue-800 hover:to-indigo-700 dark:from-blue-600 dark:to-indigo-600"
              >
                <LockKeyhole className="h-4 w-4" />
                Continue to sign in
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4">

              {/* New Password */}
              <label className="block">
                <span className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  New password
                </span>

                <div className="relative">
                  <input
                    name="newPassword"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={12}
                    maxLength={128}
                    autoComplete="new-password"
                    placeholder="At least 12 characters"
                    className={`${inputClass} pr-11`}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </label>

              {/* Confirm Password */}
              <label className="block">
                <span className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Confirm new password
                </span>

                <input
                  name="confirmPassword"
                  type="password"
                  required
                  minLength={12}
                  maxLength={128}
                  autoComplete="new-password"
                  placeholder="Re-enter new password"
                  className={inputClass}
                />
              </label>

              {/* Password Info */}
              <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/70 p-3 dark:border-blue-900/60 dark:bg-blue-950/30">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />

                <p className="text-[11px] leading-5 text-blue-800 dark:text-blue-200">
                  Use at least 12 characters and choose a password
                  you have not used before.
                </p>
              </div>

              {/* Error */}
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={status === "loading" || !token}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-600 px-4 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:-translate-y-0.5 hover:from-blue-800 hover:to-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 dark:from-blue-600 dark:to-indigo-600"
              >
                {status === "loading" ? (
                  <>
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                    Updating password...
                  </>
                ) : (
                  <>
                    <LockKeyhole className="h-4 w-4" />
                    Update password
                  </>
                )}
              </button>
            </form>
          )}

          {/* Footer */}
          <div className="mt-6 flex items-center justify-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <ShieldCheck className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />

            <p className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
              Secure HumanSafety Admin Authentication
            </p>
          </div>

        </div>
      </section>
    </main>
  );
}

export default function AdminResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center bg-slate-50 dark:bg-[#080e1b]">
          <LoaderCircle className="h-6 w-6 animate-spin text-blue-600" />
        </main>
      }
    >
      <AdminResetPasswordContent />
    </Suspense>
  );
}
