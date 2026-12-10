
"use client";

import { AlertTriangle, RefreshCw, ShieldCheck } from "lucide-react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-slate-50 px-4 py-10 text-slate-900 dark:bg-slate-950 dark:text-white">

      {/* Background decoration */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 -top-32 h-80 w-80 rounded-full bg-blue-500/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -right-32 h-80 w-80 rounded-full bg-blue-600/10 blur-3xl"
      />

      <section
        role="alert"
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-xl shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/20 sm:p-9"
      >
        {/* Brand */}
        <div className="mb-8 flex items-center justify-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-600/20">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <span className="text-lg font-bold tracking-tight">
            Human<span className="text-blue-600">Safety</span>
          </span>
        </div>

        {/* Error icon */}
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-400">
          <AlertTriangle className="h-9 w-9" strokeWidth={1.8} />
        </div>

        {/* Content */}
        <p className="mt-7 text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
          Unexpected error
        </p>

        <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Something went wrong
        </h1>

        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-600 dark:text-slate-400">
          We couldn't load this page properly. Don't worry, your next step is
          simple. Please try again.
        </p>

        {/* Action */}
        <button
          type="button"
          onClick={reset}
          className="mt-8 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30 active:scale-[0.98]"
        >
          <RefreshCw className="h-4 w-4" />
          Try again
        </button>

        <p className="mt-5 text-xs leading-5 text-slate-500 dark:text-slate-500">
          If the problem continues, please contact our support team.
        </p>

        <div className="mt-7 border-t border-slate-100 pt-5 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-400">
            © {new Date().getFullYear()} HumanSafety. All rights reserved.
          </p>
        </div>
      </section>
    </main>
  );
}
