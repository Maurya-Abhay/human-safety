import type { Metadata } from "next";
import Link from "next/link";

import {
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  ShieldCheck,
  Smartphone,
} from "lucide-react";

import { PageHero } from "@/components/public/PageHero";
import { DownloadReleaseCard } from "@/components/public/DownloadReleaseCard";

// -----------------------------------------------------------------------------
// SEO
// -----------------------------------------------------------------------------

export const metadata: Metadata = {
  title: "Download the HumanSafety App",
  description:
    "Check the latest HumanSafety app version, official download link and QR code.",
};

// -----------------------------------------------------------------------------
// Page content
// -----------------------------------------------------------------------------

const installationSteps = [
  {
    number: "01",
    title: "Review the release",
    description:
      "Check the published app version and release information before downloading.",
  },
  {
    number: "02",
    title: "Open the download link",
    description:
      "Use the download link or QR code provided with the published release.",
  },
  {
    number: "03",
    title: "Complete installation",
    description:
      "Follow your device's installation instructions and open the app after installation.",
  },
];

// -----------------------------------------------------------------------------
// Shared styles
// -----------------------------------------------------------------------------

const cardClass =
  "rounded-xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900/70";

const eyebrowClass =
  "text-xs font-semibold uppercase tracking-[0.12em] text-teal-700 dark:text-teal-400";

// -----------------------------------------------------------------------------
// Page
// -----------------------------------------------------------------------------

export default function DownloadPage() {
  return (
    <div className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* ------------------------------------------------------------------ */}
      {/* Hero */}
      {/* ------------------------------------------------------------------ */}

      <PageHero
        eyebrow="Mobile Release"
        title="HumanSafety mobile app"
        description="Find the latest published app version, review its release details and access the official download link or QR code."
      />

      {/* ------------------------------------------------------------------ */}
      {/* Download section */}
      {/* ------------------------------------------------------------------ */}

      <section
        aria-labelledby="download-release-heading"
        className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-14"
      >
        <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_0.8fr] lg:gap-8">
          {/* Main release panel */}
          <div className={`${cardClass} overflow-hidden`}>
            <div className="border-b border-slate-100 px-5 py-5 dark:border-slate-800 sm:px-6">
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300">
                  <Download className="h-5 w-5" aria-hidden="true" />
                </div>

                <div className="min-w-0">
                  <p className={eyebrowClass}>Official app release</p>

                  <h2
                    id="download-release-heading"
                    className="mt-1 text-lg font-bold tracking-tight text-slate-950 dark:text-white sm:text-xl"
                  >
                    Download HumanSafety
                  </h2>

                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-[13px]">
                    Review the currently published release information below.
                    The available download options and QR code are shown when a
                    release has been published.
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-6">
              <DownloadReleaseCard />
            </div>
          </div>

          {/* Installation guidance */}
          <aside
            aria-labelledby="installation-guide-heading"
            className={`${cardClass} p-5 sm:p-6`}
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <Smartphone className="h-5 w-5" aria-hidden="true" />
            </div>

            <h2
              id="installation-guide-heading"
              className="mt-4 text-base font-bold tracking-tight text-slate-950 dark:text-white"
            >
              Getting started
            </h2>

            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Follow these steps to access the published app release.
            </p>

            <ol className="mt-5 space-y-5">
              {installationSteps.map((step, index) => (
                <li key={step.number} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-[11px] font-bold text-teal-800 dark:bg-teal-950/80 dark:text-teal-300">
                      {step.number}
                    </span>

                    {index !== installationSteps.length - 1 && (
                      <span
                        className="mt-2 h-full min-h-5 w-px bg-slate-200 dark:bg-slate-800"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <div className="min-w-0 pb-1">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {step.title}
                    </h3>

                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {step.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-5 rounded-lg border border-amber-200/80 bg-amber-50/70 p-3.5 dark:border-amber-900/70 dark:bg-amber-950/25">
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400"
                  aria-hidden="true"
                />

                <p className="text-xs leading-relaxed text-amber-900 dark:text-amber-200/90">
                  Use the download link provided with the published release.
                  Avoid installing app files from unknown or forwarded sources.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Explore the platform */}
      {/* ------------------------------------------------------------------ */}

      <section
        aria-labelledby="explore-platform-heading"
        className="border-t border-slate-200/80 bg-slate-50 dark:border-slate-800/80 dark:bg-slate-900/40"
      >
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-14">
          <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-center">
            <div>
              <p className={eyebrowClass}>Explore the platform</p>

              <h2
                id="explore-platform-heading"
                className="mt-2 text-xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-2xl"
              >
                Understand HumanSafety before getting started
              </h2>

              <p className="mt-2 max-w-lg text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-sm">
                Learn about the platform&apos;s intended safety capabilities,
                responsible use and important service limitations.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {/* Features link */}
              <Link
                href="/features"
                className="group rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-teal-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-800 sm:p-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300">
                    <CheckCircle2
                      className="h-4 w-4"
                      aria-hidden="true"
                    />
                  </div>

                  <ArrowRight
                    className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-teal-700 dark:group-hover:text-teal-400"
                    aria-hidden="true"
                  />
                </div>

                <h3 className="mt-3 text-sm font-semibold text-slate-950 dark:text-white">
                  Explore features
                </h3>

                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Understand the tools and capabilities available on the
                  platform.
                </p>

                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400">
                  View features
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </span>
              </Link>

              {/* Safety guide link */}
              <Link
                href="/safety-guide"
                className="group rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-teal-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-800 sm:p-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300">
                    <ShieldCheck
                      className="h-4 w-4"
                      aria-hidden="true"
                    />
                  </div>

                  <ArrowRight
                    className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-teal-700 dark:group-hover:text-teal-400"
                    aria-hidden="true"
                  />
                </div>

                <h3 className="mt-3 text-sm font-semibold text-slate-950 dark:text-white">
                  Read the safety guide
                </h3>

                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Learn about trusted contacts, privacy and responsible safety
                  planning.
                </p>

                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400">
                  Read guide
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}