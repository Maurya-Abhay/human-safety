
"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { usePublicTheme } from "@/components/public/theme";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";

type Status = "idle" | "loading" | "error";

const inputClass =
  "h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-blue-400";

export default function AdminLogin() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [sessionError, setSessionError] = useState("");
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const router = useRouter();
  const theme = usePublicTheme();

  useEffect(() => {
    document.documentElement.dataset.publicTheme = theme;
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    const controller = new AbortController();

    async function checkSession() {
      try {
        const response = await fetch("/api/v1/auth/admin/session", {
          cache: "no-store",
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        if (response.ok) {
          router.replace("/admin");
          router.refresh();
          return;
        }

        if (response.status !== 401) {
          const result = await response.json().catch(() => null);
          setSessionError(
            result?.error?.message ??
              "Unable to verify your session. You can still sign in."
          );
        }
      } catch {
        if (controller.signal.aborted) return;

        setSessionError(
          "Unable to verify your session. You can still sign in."
        );
      }

      if (!controller.signal.aborted) {
        setIsCheckingSession(false);
      }
    }

    void checkSession();
    return () => controller.abort();
  }, [router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);

    setStatus("loading");
    setError("");

    try {
      const response = await fetch("/api/v1/auth/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(form.get("email") ?? "").trim(),
          password: String(form.get("password") ?? ""),
        }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        setStatus("error");
        setError(
          result?.error?.message ??
            "Unable to sign in. Check your credentials and try again."
        );
        return;
      }

      if (result?.data?.requiresPasswordChange) {
        router.replace("/admin-first-login");
      } else if (result?.data?.requiresMfaChallenge) {
        router.replace("/admin-mfa?mode=challenge");
      } else if (result?.data?.requiresMfaSetup) {
        router.replace("/admin-mfa?mode=setup");
      } else {
        router.replace("/admin");
      }

      router.refresh();
    } catch {
      setStatus("error");
      setError("Unable to connect. Please check your internet connection.");
    }
  }

  if (isCheckingSession) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div role="status" className="flex items-center gap-2 text-sm text-slate-500">
          <LoaderCircle className="h-4 w-4 animate-spin text-blue-600" />
          Checking admin session...
        </div>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#f4f7fc] px-4 py-8 dark:bg-[#080f1e]">

      {/* Background */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-32 -top-32 h-80 w-80 rounded-full bg-blue-500/10 blur-[100px]" />
        <div className="absolute -bottom-40 -right-32 h-96 w-96 rounded-full bg-indigo-500/10 blur-[110px]" />
      </div>

      <div className="relative grid w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_20px_70px_-30px_rgba(15,23,42,0.2)] dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-2">

        {/* Left Panel */}
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-blue-700 via-blue-800 to-indigo-950 p-8 text-white lg:flex">

          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full border border-white/10" />

          <div className="relative">
            <Link href="/" className="inline-flex items-center gap-3">
              <Image
                src={theme === "dark" ? "/dark-logo.webp" : "/light-logo.webp"}
                alt="HumanSafety"
                width={42}
                height={42}
                className="h-10 w-10 rounded-lg object-cover"
              />
              <span className="text-base font-bold tracking-tight">
                HumanSafety
              </span>
            </Link>

            <div className="mt-16">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-semibold tracking-wider text-blue-100">
                <ShieldCheck className="h-3.5 w-3.5" />
                SECURE ADMIN ACCESS
              </div>

              <h1 className="mt-6 text-3xl font-bold leading-tight tracking-tight">
                Manage your platform.
                <span className="mt-1 block text-blue-200">
                  Stay in control.
                </span>
              </h1>

              <p className="mt-4 max-w-xs text-sm leading-7 text-blue-100/80">
                Access your administration dashboard to manage staff,
                organizations, security and platform operations.
              </p>
            </div>
          </div>

          <div className="relative border-t border-white/15 pt-5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <LockKeyhole className="h-4 w-4 text-blue-200" />
              Authorized staff only
            </div>
            <p className="mt-2 text-xs leading-relaxed text-blue-100/70">
              Role-based access, secure authentication and audit logging.
            </p>
          </div>
        </aside>

        {/* Login Panel */}
        <section className="p-5 sm:p-8">

          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to website
            </Link>

            <span className="rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              Admin Portal
            </span>
          </div>

          <div className="mt-9">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400">
              <ShieldCheck className="h-5 w-5" />
            </div>

            <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              Welcome back
            </h2>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Sign in with your authorized staff credentials.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          {sessionError && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
            >
              {sessionError}
            </div>
          )}

          <form onSubmit={submit} className="mt-7 space-y-5">

            <fieldset disabled={status === "loading"} className="space-y-4">

              <label className="grid gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                Staff email

                <input
                  name="email"
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="username"
                  placeholder="name@company.com"
                  className={inputClass}
                />
              </label>

              <label className="grid gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                Password

                <div className="relative">
                  <input
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className={`${inputClass} pr-11`}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-blue-700 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </label>

            </fieldset>

            <div className="flex justify-end">
              <Link
                href="/admin-forgot-password"
                className="text-xs font-semibold text-blue-700 transition hover:underline dark:text-blue-400"
              >
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={status === "loading"}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {status === "loading" ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  <LockKeyhole className="h-4 w-4" />
                  Sign in to dashboard
                </>
              )}
            </button>
          </form>

          <div className="mt-7 flex items-center justify-center gap-2 border-t border-slate-100 pt-5 text-[11px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
            <LockKeyhole className="h-3.5 w-3.5" />
            Secure authentication · HumanSafety
          </div>
        </section>
      </div>
    </main>
  );
}
