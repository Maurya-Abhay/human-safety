"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  CheckCircle2,
  Clock3,
  Download,
  ExternalLink,
  LoaderCircle,
  Smartphone,
} from "lucide-react";

type Release = { version: string; downloadUrl: string; qrCode: string };
type ReleaseState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "unavailable" }
  | { status: "ready"; release: Release };

export function DownloadReleaseCard() {
  const [state, setState] = useState<ReleaseState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadRelease() {
      try {
        const response = await fetch("/api/v1/public/app-release", {
          signal: controller.signal,
        });
        const body = await response.json().catch(() => null);
        if (
          !response.ok ||
          !body?.success ||
          typeof body.data?.available !== "boolean"
        ) {
          throw new Error("App release lookup failed.");
        }
        if (!active) return;
        if (!body.data.available) {
          setState({ status: "unavailable" });
          return;
        }
        const { version, downloadUrl, qrCode } = body.data as Release;
        if (
          typeof version !== "string" ||
          typeof downloadUrl !== "string" ||
          typeof qrCode !== "string" ||
          !qrCode.startsWith("data:image/png;base64,")
        ) {
          throw new Error("App release data is incomplete.");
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

  return (
    <div className="flex-1">
      {state.status === "loading" ? (
        <p
          role="status"
          className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400 sm:text-sm"
        >
          <LoaderCircle className="h-4 w-4 animate-spin text-teal-700 dark:text-teal-400" />
          Loading current app version...
        </p>
      ) : state.status === "error" ? (
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300">
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
            Temporarily unavailable
          </span>
          <h2 className="mt-3 text-lg font-bold tracking-tight text-slate-950 dark:text-white sm:text-xl">
            Download details could not be loaded.
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-[13.5px]">
            Please try again. No unverified download link is shown.
          </p>
          <button
            type="button"
            onClick={() => setAttempt((value) => value + 1)}
            className="mt-4 inline-flex h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:text-teal-300 sm:text-sm"
          >
            Try again
          </button>
        </div>
      ) : state.status === "unavailable" ? (
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300">
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
            Not published yet
          </span>
          <h2 className="mt-3 text-lg font-bold tracking-tight text-slate-950 dark:text-white sm:text-xl">
            App download details are not available yet.
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-[13.5px]">
            The team can publish the current version and official link in admin
            settings. A QR code will be generated automatically.
          </p>
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-slate-200/80 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <Smartphone
              className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400"
              aria-hidden="true"
            />
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Only a configured official HTTPS link is shown here.
            </p>
          </div>
        </div>
      ) : (
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Current release
          </span>
          <h2 className="mt-3 text-lg font-bold tracking-tight text-slate-950 dark:text-white sm:text-xl">
            HumanSafety app · Version {state.release.version}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-[13.5px]">
            Download the current app using the official link below, or scan its
            QR code with your phone.
          </p>
          <div className="mt-5 grid gap-5 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="flex flex-col items-start gap-2.5">
              <a
                href={state.release.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-teal-700 px-4 text-xs font-medium text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:bg-teal-600 dark:hover:bg-teal-500 sm:text-sm"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download version {state.release.version}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <p className="break-all font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {state.release.downloadUrl}
              </p>
            </div>
            <div className="justify-self-center rounded-xl border border-slate-200/90 bg-white p-2.5 text-center dark:border-slate-800 dark:bg-slate-950">
              <Image
                src={state.release.qrCode}
                alt={`QR code for HumanSafety app version ${state.release.version}`}
                width={160}
                height={160}
                unoptimized
                className="rounded-lg"
              />
              <p className="mt-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Scan to download
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}