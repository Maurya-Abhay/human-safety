import Link from "next/link";
import { ArrowLeft, Home, ShieldAlert } from "lucide-react";
import { Header } from "@/components/public/Header";
import { Footer } from "@/components/public/Footer";

export default function NotFound() {
  return (
    <div className="public-theme flex min-h-dvh flex-col bg-white">
      <Header />
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-10">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-800">
            <ShieldAlert className="h-7 w-7" />
          </span>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-teal-700">Error 404</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Page not found</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">This page may have moved, or the address may be incorrect.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/" className="inline-flex h-10 items-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800">
              <Home className="h-4 w-4" />Go home
            </Link>
            <Link href="/contact" className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
              <ArrowLeft className="h-4 w-4" />Contact support
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
