"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";

export default function AdminError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section role="alert" className="mx-auto mt-8 max-w-xl rounded-2xl border border-rose-500/25 bg-white p-8 text-center shadow-sm dark:bg-slate-900/75 sm:p-10">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-700 dark:text-rose-300">
        <AlertTriangle className="h-7 w-7" />
      </span>
      <h2 className="mt-5 text-xl font-bold tracking-tight text-slate-950 dark:text-white">This page couldn’t load</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">An unexpected error occurred. Your other Admin Console pages are still available.</p>
      <button type="button" onClick={reset} className="mt-6 inline-flex h-10 items-center gap-2 rounded-lg bg-teal-600 px-4 text-sm font-semibold text-white transition hover:bg-teal-700">
        <RefreshCw className="h-4 w-4" />Try again
      </button>
    </section>
  );
}
