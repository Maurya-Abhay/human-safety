
import Link from "next/link";
import { ArrowLeft, Home, ShieldAlert, Search } from "lucide-react";
import { Header } from "@/components/public/Header";
import { Footer } from "@/components/public/Footer";

export default function NotFound() {
  return (
    <div className="public-theme flex min-h-dvh flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-white">

      <Header />

      <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-16 sm:py-20">

        {/* Background decoration */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-32 top-0 h-72 w-72 rounded-full bg-blue-500/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -right-32 h-80 w-80 rounded-full bg-blue-600/10 blur-3xl"
        />

        <section className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-xl shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/20 sm:p-10">

          {/* Brand icon */}
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border border-blue-100 bg-blue-50 text-blue-600 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-400">
            <ShieldAlert className="h-10 w-10" strokeWidth={1.7} />
          </div>

          {/* Error code */}
          <p className="mt-7 text-xs font-extrabold uppercase tracking-[0.22em] text-blue-600">
            Error 404 · Page not found
          </p>

          {/* Heading */}
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            Lost your way?
          </h1>

          <p className="mx-auto mt-4 max-w-md text-sm leading-7 text-slate-600 dark:text-slate-400">
            The page you are looking for doesn't exist, may have moved,
            or the link might be incorrect. Let's get you back on track.
          </p>

          {/* Visual separator */}
          <div className="mx-auto my-7 flex max-w-xs items-center gap-3">
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <Search className="h-4 w-4 text-slate-400" />
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          {/* Actions */}
          <div className="flex flex-col justify-center gap-3 sm:flex-row">

            <Link
              href="/"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30 active:scale-[0.98]"
            >
              <Home className="h-4 w-4" />
              Back to homepage
            </Link>

            <Link
              href="/contact"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-bold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-800 dark:hover:bg-blue-950/30"
            >
              <ArrowLeft className="h-4 w-4" />
              Contact support
            </Link>

          </div>

          {/* Footer note */}
          <div className="mt-9 border-t border-slate-100 pt-5 dark:border-slate-800">
            <p className="text-xs leading-5 text-slate-500 dark:text-slate-500">
              Need assistance? HumanSafety support is here to help.
            </p>
          </div>

        </section>
      </main>

      <Footer />

    </div>
  );
}
