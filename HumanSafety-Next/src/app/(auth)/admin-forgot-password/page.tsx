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
} from "lucide-react";

type State = "idle" | "loading" | "sent" | "error";

const inputClass =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-600 dark:focus:border-teal-400";

export default function AdminForgotPasswordPage() {
  const [status, setStatus] = useState<State>("idle");
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("loading");
    setError("");
    try {
      const response = await fetch("/api/v1/auth/admin/password/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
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
    <main className="flex min-h-dvh flex-col justify-between bg-slate-100 px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6">
      <div className="mx-auto flex w-full max-w-md flex-1 items-center">
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
            <Link
              href="/admin-login"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to sign in
            </Link>
            <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
              Reset password
            </span>
          </div>

          <div className="mt-4">
            <h1 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
              Forgot password?
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Enter your staff email and we will send a reset link if an
              active account matches.
            </p>
          </div>

          {status === "sent" ? (
            <div
              role="status"
              className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-100"
            >
              <div className="flex items-center gap-2 text-sm font-semibold">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <span>Reset link sent</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-emerald-900/85 dark:text-emerald-200/85 sm:text-sm">
                Check your inbox and spam folder. Links expire after 30
                minutes.
              </p>
              <button
                type="button"
                onClick={() => setStatus("idle")}
                className="mt-3 inline-flex h-8 items-center rounded-lg border border-emerald-300/70 bg-white px-3 text-xs font-semibold text-teal-800 transition hover:bg-emerald-100/60 dark:border-emerald-800 dark:bg-slate-900 dark:text-teal-300 dark:hover:bg-slate-800"
              >
                Send again
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-5 space-y-4">
              <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
                <span>Email</span>
                <div className="relative">
                  <input
                    type="email"
                    required
                    maxLength={254}
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="name@company.com"
                    className={`${inputClass} pr-9 font-normal`}
                  />
                  <Mail
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                </div>
              </label>

              {status === "error" && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200 sm:text-sm"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400"
                    aria-hidden="true"
                  />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={status === "loading"}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                {status === "loading" && (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                )}
                {status === "loading" ? "Sending..." : "Send reset email"}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}