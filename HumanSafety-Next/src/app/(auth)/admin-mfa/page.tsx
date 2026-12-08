"use client";

import Image from "next/image";
import Link from "next/link";
import { Suspense, useState } from "react";
import type { FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  LoaderCircle,
  ShieldCheck,
} from "lucide-react";

type Mode = "setup" | "challenge";
type State = "idle" | "loading" | "ready" | "verifying" | "success";
type ApiResult = {
  data?: {
    otpauthUri?: string;
    qrDataUrl?: string;
    recoveryCodes?: string[];
  };
  error?: { message?: string };
};

const codeInputClass =
  "h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-center text-lg font-semibold tracking-[0.38em] text-slate-900 outline-none transition placeholder:tracking-[0.38em] placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-600 dark:focus:border-teal-400";

function AdminMfaContent() {
  const [status, setStatus] = useState<State>("idle");
  const [uri, setUri] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const router = useRouter();
  const mode: Mode =
    useSearchParams().get("mode") === "challenge" ? "challenge" : "setup";

  async function startSetup() {
    setStatus("loading");
    setMessage("");
    setIsError(false);
    try {
      const response = await fetch("/api/v1/auth/mfa/setup", {
        method: "POST",
      });
      const result: ApiResult = await response.json().catch(() => ({}));
      if (!response.ok || !result.data?.otpauthUri) {
        throw new Error(
          result.error?.message ?? "MFA setup could not be started."
        );
      }
      setUri(result.data.otpauthUri);
      setQrDataUrl(result.data.qrDataUrl ?? "");
      setStatus("ready");
    } catch (error) {
      setStatus("idle");
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "MFA setup failed."
      );
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setIsError(true);
      setMessage("Enter a valid six-digit code.");
      return;
    }
    setStatus("verifying");
    setMessage("");
    setIsError(false);
    try {
      const endpoint =
        mode === "challenge"
          ? "/api/v1/auth/admin/mfa/verify"
          : "/api/v1/auth/mfa/verify-setup";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const result: ApiResult = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error?.message ?? "Verification failed.");
      }
      if (mode === "challenge") {
        router.replace("/admin");
        router.refresh();
        return;
      }
      setRecoveryCodes(result.data?.recoveryCodes ?? []);
      setStatus("success");
      setMessage("MFA is enabled. Save your recovery codes before continuing.");
    } catch (error) {
      setStatus(mode === "challenge" ? "idle" : "ready");
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Verification failed."
      );
    }
  }

  async function copyCodes() {
    try {
      await navigator.clipboard.writeText(recoveryCodes.join("\n"));
      setCopied(true);
    } catch {
      setIsError(true);
      setMessage(
        "Clipboard unavailable. Select and copy the recovery codes manually."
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
              {mode === "challenge" ? "Challenge" : "Setup"}
            </span>
          </div>

          <div className="mt-4">
            <h1 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
              {mode === "challenge"
                ? "Two-factor verification"
                : "Multi-factor authentication"}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {mode === "challenge"
                ? "Enter the 6-digit code from your authenticator app."
                : "Set up an authenticator app for your account."}
            </p>
          </div>

          {message && (
            <div
              role={isError ? "alert" : "status"}
              className={`mt-4 flex items-start gap-2 rounded-lg border p-3 text-xs sm:text-sm ${
                isError
                  ? "border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
                  : "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
              }`}
            >
              {isError ? (
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                  aria-hidden="true"
                />
              )}
              <span>{message}</span>
            </div>
          )}

          {mode === "setup" && status === "idle" && (
            <div className="mt-5 space-y-4">
              <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400 sm:text-sm">
                Generate a QR code and scan it with your authenticator app.
              </p>
              <button
                type="button"
                onClick={() => {
                  void startSetup();
                }}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Generate QR code
              </button>
            </div>
          )}

          {mode === "setup" && status === "loading" && (
            <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-7 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              <LoaderCircle className="h-4 w-4 animate-spin text-teal-700 dark:text-teal-400" />
              Generating setup...
            </div>
          )}

          {mode === "setup" &&
            (status === "ready" || status === "verifying") && (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                  {qrDataUrl ? (
                    <div className="flex justify-center rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                      <Image
                        src={qrDataUrl}
                        alt="Authenticator setup QR code"
                        width={184}
                        height={184}
                        unoptimized
                        className="h-auto w-full max-w-[184px]"
                      />
                    </div>
                  ) : (
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      QR code unavailable. Use the URI below.
                    </p>
                  )}

                  <details className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
                    <summary className="cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Manual setup key
                    </summary>
                    <code className="mt-2 block break-all rounded bg-slate-50 p-2 font-mono text-[11px] text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                      {uri}
                    </code>
                  </details>
                </div>

                <form onSubmit={verify} className="space-y-4">
                  <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
                    <span>Verification code</span>
                    <input
                      value={code}
                      onChange={(event) =>
                        setCode(
                          event.target.value.replace(/\D/g, "").slice(0, 6)
                        )
                      }
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      autoComplete="one-time-code"
                      required
                      placeholder="000000"
                      className={codeInputClass}
                    />
                  </label>

                  <button
                    disabled={status === "verifying" || code.length !== 6}
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500"
                  >
                    {status === "verifying" && (
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                    )}
                    {status === "verifying" ? "Verifying..." : "Verify & enable"}
                  </button>
                </form>
              </div>
            )}

          {mode === "challenge" && (
            <form onSubmit={verify} className="mt-5 space-y-4">
              <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
                <span>6-digit code</span>
                <input
                  value={code}
                  onChange={(event) =>
                    setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  autoComplete="one-time-code"
                  required
                  placeholder="000000"
                  className={codeInputClass}
                />
              </label>

              <button
                disabled={status === "verifying" || code.length !== 6}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                {status === "verifying" && (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                )}
                {status === "verifying" ? "Verifying..." : "Continue"}
              </button>
            </form>
          )}

          {mode === "setup" && status === "success" && (
            <div className="mt-5 space-y-4">
              {recoveryCodes.length > 0 ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Recovery codes
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void copyCodes();
                      }}
                      className="inline-flex h-7 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      {copied ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {recoveryCodes.map((item) => (
                      <code
                        key={item}
                        className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-center font-mono text-xs font-semibold text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                      >
                        {item}
                      </code>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                  No recovery codes returned.
                </p>
              )}

              <button
                type="button"
                disabled={recoveryCodes.length === 0}
                onClick={() => {
                  router.replace("/admin");
                  router.refresh();
                }}
                className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                Continue
              </button>
            </div>
          )}
        </div>
      </div>

    </main>
  );
}

export default function AdminMfaPage() {
  return (
    <Suspense fallback={null}>
      <AdminMfaContent />
    </Suspense>
  );
}