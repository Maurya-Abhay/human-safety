
"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  LoaderCircle,
  Mail,
  ShieldCheck,
} from "lucide-react";

type State = "idle" | "loading" | "sent" | "error";

const inputClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-4 pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-blue-400";

export default function AdminForgotPasswordPage() {
  const [status, setStatus] = useState<State>("idle");
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("loading");
    setError("");

    try {
      const response = await fetch(
        "/api/v1/auth/admin/password/forgot",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim() }),
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.error?.message ?? "Unable to request a reset email."
        );
      }

      setStatus("sent");
    } catch (reason) {
      setStatus("error");
      setError(
        reason instanceof Error
          ? reason.message
          : "Unable to request a reset email."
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

      {/* Card */}
      <section className="w-full max-w-[410px] overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_24px_80px_-25px_rgba(30,64,175,0.18)] dark:border-slate-800 dark:bg-[#101a2b] dark:shadow-black/30">

        {/* Top accent */}
        <div className="h-1 w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-blue-400" />

        <div className="p-5 sm:p-7">

          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
            <Link
              href="/admin-login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to sign in
            </Link>

            <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300">
              Password reset
            </span>
          </div>

          {/* Icon */}
          <div className="mt-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-700 shadow-sm dark:border-blue-900 dark:from-blue-950 dark:to-indigo-950 dark:text-blue-400">
            <ShieldCheck className="h-6 w-6" />
          </div>

          {/* Title */}
          <div className="mt-5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              Forgot password?
            </h1>

            <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
              No worries. Enter your registered staff email and
              we'll send you a password reset link if an active
              account matches.
            </p>
          </div>

          {/* Success */}
          {status === "sent" ? (
            <div
              role="status"
              className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-5 w-5" />
                Reset link requested
              </div>

              <p className="mt-2 text-xs leading-5 text-emerald-800/80 dark:text-emerald-200/80">
                If your account matches, check your inbox and spam
                folder. Reset links expire after 30 minutes.
              </p>

              <button
                type="button"
                onClick={() => setStatus("idle")}
                className="mt-4 h-9 rounded-lg border border-emerald-300 bg-white px-4 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300 dark:hover:bg-slate-800"
              >
                Send again
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4">

              {/* Email */}
              <label className="block">
                <span className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Staff email address
                </span>

                <div className="relative">
                  <input
                    type="email"
                    required
                    maxLength={254}
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="name@company.com"
                    className={inputClass}
                  />

                  <Mail className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
              </label>

              {/* Error */}
              {status === "error" && (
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
                disabled={status === "loading"}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-600 px-4 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:-translate-y-0.5 hover:from-blue-800 hover:to-indigo-700 hover:shadow-blue-600/30 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 dark:from-blue-600 dark:to-indigo-600"
              >
                {status === "loading" ? (
                  <>
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                    Sending request...
                  </>
                ) : (
                  <>
                    <Mail className="h-4 w-4" />
                    Send reset link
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
