import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";

export default function AdminNotFound() {
  return (
    <section className="mx-auto mt-8 max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900/75 sm:p-10">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-500/10 text-teal-700 dark:text-teal-300">
        <SearchX className="h-7 w-7" />
      </span>
      <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-teal-700 dark:text-teal-300">Error 404</p>
      <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">Admin page not found</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">This Admin Console page doesn’t exist or may have moved.</p>
      <Link href="/admin" className="mt-6 inline-flex h-10 items-center gap-2 rounded-lg bg-teal-600 px-4 text-sm font-semibold text-white transition hover:bg-teal-700">
        <ArrowLeft className="h-4 w-4" />Back to dashboard
      </Link>
    </section>
  );
}
