
"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  CheckCircle2,
  Clock3,
  Download,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  Smartphone,
} from "lucide-react";

type Release = {
  version: string;
  downloadUrl: string;
  qrCode: string;
};

type ReleaseState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "unavailable" }
  | { status: "ready"; release: Release };

export function DownloadReleaseCard() {
  const [state, setState] = useState<ReleaseState>({
    status: "loading",
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadRelease() {
      try {
        const response = await fetch("/api/v1/public/app-release", {
          signal: controller.signal,
          cache: "no-store",
        });

        const body = await response.json().catch(() => null);

        if (
          !response.ok ||
          !body?.success ||
          typeof body.data?.available !== "boolean"
        ) {
          throw new Error("Unable to load release.");
        }

        if (!active) return;

        if (!body.data.available) {
          setState({ status: "unavailable" });
          return;
        }

        const { version, downloadUrl, qrCode } = body.data;

        if (
          typeof version !== "string" ||
          typeof downloadUrl !== "string" ||
          !/^https:\/\//i.test(downloadUrl) ||
          typeof qrCode !== "string" ||
          !qrCode.startsWith("data:image/png;base64,")
        ) {
          throw new Error("Invalid release information.");
        }

        setState({
          status: "ready",
          release: { version, downloadUrl, qrCode },
        });
      } catch {
        if (active && !controller.signal.aborted) {
          setState({ status: "error" });
        }
      }
    }

    void loadRelease();

    return () => {
      active = false;
      controller.abort();
    };
  }, [attempt]);

  const retry = () => {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  };

  const badgeClass =
    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold";

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">

      {/* Subtle blue accent */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-700 via-blue-500 to-sky-400"
      />

      {state.status === "loading" && (
        <div
          role="status"
          className="flex min-h-32 items-center justify-center gap-3"
        >
          <LoaderCircle className="h-5 w-5 animate-spin text-blue-600" />
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            Loading latest app version...
          </p>
        </div>
      )}

      {state.status === "error" && (
        <div className="py-3">
          <span className={`${badgeClass} border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-400`}>
            <Clock3 className="h-3.5 w-3.5" />
            Temporarily unavailable
          </span>

          <h2 className="mt-4 text-xl font-bold tracking-tight text-slate-950 dark:text-white">
            Unable to load download details
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
            Something went wrong while checking the latest release.
            Please try again.
          </p>

          <button
            type="button"
            onClick={retry}
            className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30"
          >
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
        </div>
      )}

      {state.status === "unavailable" && (
        <div className="py-3">
          <span className={`${badgeClass} border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-400`}>
            <Clock3 className="h-3.5 w-3.5" />
            Coming soon
          </span>

          <div className="mt-4 flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
              <Smartphone className="h-6 w-6" />
            </div>

            <div>
              <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                App download is not published yet
              </h2>
              <p className="mt-1.5 text-sm leading-6 text-slate-600 dark:text-slate-400">
                The latest version and official download link will
                appear here once published by our team.
              </p>
            </div>
          </div>

          <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-500 dark:bg-slate-950 dark:text-slate-400">
            Only verified official HTTPS download links are displayed.
          </p>
        </div>
      )}

      {state.status === "ready" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className={`${badgeClass} border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300`}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Latest release
            </span>

            <span className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              v{state.release.version}
            </span>
          </div>

          <div className="mt-5 grid gap-6 sm:grid-cols-[1fr_auto] sm:items-center">
            {/* Download information */}
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-600/20">
                  <Smartphone className="h-6 w-6" />
                </div>

                <div>
                  <h2 className="text-lg font-bold tracking-tight text-slate-950 dark:text-white">
                    HumanSafety App
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Official Android application
                  </p>
                </div>
              </div>

              <p className="mt-4 max-w-md text-sm leading-6 text-slate-600 dark:text-slate-400">
                Get the latest HumanSafety app directly from our
                official download link. You can also scan the QR
                code using your phone.
              </p>

              <a
                href={state.release.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30 active:scale-[0.98]"
              >
                <Download className="h-4 w-4" />
                Download app
                <ExternalLink className="h-3.5 w-3.5" />
              </a>

              <p className="mt-3 break-all font-mono text-[10px] leading-5 text-slate-400">
                {state.release.downloadUrl}
              </p>
            </div>

            {/* QR Code */}
            <div className="mx-auto w-fit rounded-2xl border border-slate-200 bg-white p-3 text-center dark:border-slate-700 dark:bg-white sm:mx-0">
              <Image
                src={state.release.qrCode}
                alt={`QR code for HumanSafety app version ${state.release.version}`}
                width={144}
                height={144}
                unoptimized
                className="h-36 w-36 rounded-lg"
              />

              <p className="mt-2 text-xs font-semibold text-slate-700">
                Scan to download
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">
                Quick & easy installation
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
