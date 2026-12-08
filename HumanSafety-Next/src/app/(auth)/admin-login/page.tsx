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
} from "lucide-react";

type Status = "idle" | "loading" | "error";

const inputClass =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-600 dark:focus:border-teal-400";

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

    async function checkExistingSession() {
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
              "Unable to verify your existing admin session. You can still sign in below."
          );
        }
        setIsCheckingSession(false);
      } catch {
        if (controller.signal.aborted) return;
        setSessionError(
          "Unable to verify your existing admin session. You can still sign in below."
        );
        setIsCheckingSession(false);
      }
    }

    void checkExistingSession();
    return () => controller.abort();
  }, [router]);

  if (isCheckingSession) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-slate-100 px-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <div
          role="status"
          className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300"
        >
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Checking your admin session...</span>
        </div>
      </main>
    );
  }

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
      setError(
        "Unable to connect. Check your internet connection and try again."
      );
    }
  }

  return (
    <main className="flex min-h-dvh flex-col justify-between bg-slate-100 px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6">
      <div className="mx-auto flex w-full max-w-4xl flex-1 items-center">
        <div className="grid w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-[0.92fr_1.08fr]">
          {/* Left panel */}
          <aside className="hidden flex-col justify-between border-r border-slate-200 bg-slate-50 p-7 dark:border-slate-800 dark:bg-slate-950/60 lg:flex">
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-2 text-slate-900 dark:text-white"
              >
                <Image
                  src={theme === "dark" ? "/dark-logo.webp" : "/light-logo.webp"}
                  alt=""
                  width={40}
                  height={40}
                  sizes="40px"
                  className="h-10 w-10 shrink-0 rounded-lg object-cover ring-1 ring-slate-200/70 dark:ring-slate-700"
                />
                <span className="text-sm font-bold tracking-tight">
                  HumanSafety
                </span>
              </Link>

              <h1 className="mt-7 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                Admin Console
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Manage staff accounts, organizations, security settings, and
                platform operations.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <LockKeyhole
                  className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400"
                  aria-hidden="true"
                />
                <span>Authorized staff</span>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Access and actions are governed by your role and audit logging.
              </p>
            </div>
          </aside>

          {/* Login form panel */}
          <div className="p-6 sm:p-7">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-400"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to website
              </Link>
              <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                Sign in
              </span>
            </div>

            <div className="mt-5">
              <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                Sign in
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Enter your staff email and password to continue.
              </p>
            </div>

            {status === "error" && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200 sm:text-sm"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400"
                  aria-hidden="true"
                />
                <span>{error}</span>
              </div>
            )}

            {sessionError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200 sm:text-sm"
              >
                {sessionError}
              </div>
            )}

            <form onSubmit={submit} className="mt-5 space-y-4">
              <fieldset disabled={status === "loading"} className="space-y-4">
                <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
                  <span>Email</span>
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

                <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
                  <span>Password</span>
                  <div className="relative">
                    <input
                      name="password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      className={`${inputClass} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </label>
              </fieldset>

              <div className="flex items-center justify-end">
                <Link
                  href="/admin-forgot-password"
                  className="text-xs font-semibold text-teal-700 transition hover:underline dark:text-teal-400"
                >
                  Forgot password?
                </Link>
              </div>

              <button
                type="submit"
                disabled={status === "loading"}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                {status === "loading" && (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                )}
                {status === "loading" ? "Signing in..." : "Sign in"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}