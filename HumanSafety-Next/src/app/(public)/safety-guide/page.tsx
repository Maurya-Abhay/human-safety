import type { Metadata } from "next";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Clock3,
  LockKeyhole,
  MapPin,
  PhoneCall,
  ShieldCheck,
  Users,
} from "lucide-react";

import { PageHero } from "@/components/public/PageHero";

// -----------------------------------------------------------------------------
// SEO
// -----------------------------------------------------------------------------

export const metadata: Metadata = {
  title: "Safety Guide",
  description:
    "Practical guidance on emergency preparedness, trusted contacts, consent-based location sharing and responsible use of HumanSafety.",
};

// -----------------------------------------------------------------------------
// Guide content
// -----------------------------------------------------------------------------

type SafetyGuideline = {
  number: string;
  title: string;
  description: string;
  icon: LucideIcon;
  points: string[];
};

const guidelines: SafetyGuideline[] = [
  {
    number: "01",
    icon: AlertTriangle,
    title: "Prioritize immediate safety",
    description:
      "When you face immediate danger, focus on getting appropriate help. Contact the emergency services available in your location. Do not wait for an application notification or response before seeking urgent assistance.",
    points: [
      "Use the appropriate local emergency number.",
      "Follow instructions from qualified emergency responders.",
      "Do not rely on an app as a replacement for emergency services.",
    ],
  },
  {
    number: "02",
    icon: Users,
    title: "Keep trusted contacts updated",
    description:
      "Choose people you trust and make sure their contact information is current. Explain what types of safety updates they may receive and what you expect them to do.",
    points: [
      "Review your trusted contacts periodically.",
      "Remove contacts when access is no longer appropriate.",
      "Make sure everyone understands their responsibilities.",
    ],
  },
  {
    number: "03",
    icon: MapPin,
    title: "Share only what is necessary",
    description:
      "Location information is sensitive. Before starting a share, understand who will receive it, why it is needed and how long access is expected to remain active.",
    points: [
      "Check recipients before sharing.",
      "Use the appropriate sharing duration and precision.",
      "Stop sharing when the original purpose has ended.",
    ],
  },
  {
    number: "04",
    icon: Clock3,
    title: "Treat missed check-ins carefully",
    description:
      "A missed check-in indicates that an expected response has not been recorded. It does not independently prove that someone is in danger.",
    points: [
      "Consider the person's schedule and circumstances.",
      "Use an appropriate trusted contact method to follow up.",
      "Escalate to local emergency services when the situation warrants it.",
    ],
  },
  {
    number: "05",
    icon: BellRing,
    title: "Understand notification status",
    description:
      "A notification being created or sent does not necessarily mean that its recipient has seen it. Understand the difference between system processing, delivery and an explicit acknowledgment.",
    points: [
      "Check the latest available delivery information.",
      "Do not assume that an unacknowledged alert has been acted upon.",
      "Use another appropriate contact method when needed.",
    ],
  },
  {
    number: "06",
    icon: LockKeyhole,
    title: "Protect your personal information",
    description:
      "Keep account credentials private and review the permissions associated with your safety information. Share sensitive details only when there is a clear reason.",
    points: [
      "Use a strong, unique password.",
      "Never share OTPs or account recovery codes.",
      "Review privacy settings and access permissions.",
    ],
  },
];

// -----------------------------------------------------------------------------
// Shared styles
// -----------------------------------------------------------------------------

const eyebrowClass =
  "text-xs font-semibold uppercase tracking-[0.12em] text-teal-700 dark:text-teal-400";

const sectionTitleClass =
  "mt-2 text-xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-2xl";

const bodyTextClass =
  "text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-[13.5px]";

const cardClass =
  "rounded-xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900/70";

// -----------------------------------------------------------------------------
// Reusable components
// -----------------------------------------------------------------------------

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="max-w-2xl">
      <p className={eyebrowClass}>{eyebrow}</p>

      <h2 className={sectionTitleClass}>{title}</h2>

      {description && <p className={`mt-2 ${bodyTextClass}`}>{description}</p>}
    </div>
  );
}

function IconTile({
  icon: Icon,
  variant = "teal",
}: {
  icon: LucideIcon;
  variant?: "teal" | "amber";
}) {
  const styles =
    variant === "amber"
      ? "bg-white text-amber-700 dark:bg-amber-950/80 dark:text-amber-400"
      : "bg-teal-50 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300";

  return (
    <div
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${styles}`}
    >
      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
    </div>
  );
}

function GuidancePoints({ points }: { points: string[] }) {
  return (
    <ul className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
      {points.map((point) => (
        <li key={point} className="flex items-start gap-2.5">
          <CheckCircle2
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400"
            aria-hidden="true"
          />

          <span className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {point}
          </span>
        </li>
      ))}
    </ul>
  );
}

function SafetyGuidelineCard({
  guideline,
}: {
  guideline: SafetyGuideline;
}) {
  const { number, title, description, icon: Icon, points } = guideline;

  return (
    <article
      className={`${cardClass} flex h-full flex-col p-5 transition-colors duration-200 hover:border-teal-300 dark:hover:border-teal-800 sm:p-5`}
    >
      <div className="flex items-center justify-between gap-3">
        <IconTile icon={Icon} />

        <span className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-semibold tracking-wider text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          {number}
        </span>
      </div>

      <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-slate-950 dark:text-white">
        {title}
      </h3>

      <p className={`mt-2 ${bodyTextClass}`}>{description}</p>

      <div className="mt-auto">
        <GuidancePoints points={points} />
      </div>
    </article>
  );
}

// -----------------------------------------------------------------------------
// Page
// -----------------------------------------------------------------------------

export default function SafetyGuidePage() {
  return (
    <div className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* ------------------------------------------------------------------ */}
      {/* Hero */}
      {/* ------------------------------------------------------------------ */}

      <PageHero
        eyebrow="Practical Guidance"
        title="Safety starts with informed decisions"
        description="Practical guidance to help you prepare, communicate with trusted people and use safety features responsibly."
      />

      {/* ------------------------------------------------------------------ */}
      {/* Immediate emergency notice */}
      {/* ------------------------------------------------------------------ */}

      <section
        aria-labelledby="immediate-safety-heading"
        className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-10"
      >
        <div className="rounded-xl border border-amber-200/90 bg-amber-50/80 p-4 dark:border-amber-800/60 dark:bg-amber-950/30 sm:p-5">
          <div className="flex items-start gap-3.5">
            <IconTile icon={AlertTriangle} variant="amber" />

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="immediate-safety-heading"
                  className="text-sm font-semibold text-slate-950 dark:text-amber-100"
                >
                  Are you facing immediate danger?
                </h2>

                <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
                  Important
                </span>
              </div>

              <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-amber-200/80 sm:text-[13.5px]">
                Contact the appropriate emergency service in your location
                immediately. HumanSafety is not an emergency dispatch service
                and cannot guarantee that help will be contacted or dispatched.
              </p>

              <Link
                href="/emergency-disclaimer"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 transition-colors hover:text-amber-950 dark:text-amber-300 dark:hover:text-amber-100"
              >
                Understand emergency limitations
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Guide introduction */}
      {/* ------------------------------------------------------------------ */}

      <section
        aria-labelledby="guidelines-heading"
        className="mx-auto max-w-6xl px-4 pb-6 pt-12 sm:px-6 sm:pb-7 sm:pt-14"
      >
        <SectionHeading
          eyebrow="Practical recommendations"
          title="Six principles for responsible safety planning"
          description="These guidelines support thoughtful preparation and communication. They are not a substitute for professional advice or emergency response."
        />
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Six safety guidelines */}
      {/* ------------------------------------------------------------------ */}

      <section
        aria-label="Six safety guidelines"
        className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 sm:pb-14"
      >
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {guidelines.map((guideline) => (
            <SafetyGuidelineCard
              key={guideline.number}
              guideline={guideline}
            />
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Emergency assistance and FAQ */}
      {/* ------------------------------------------------------------------ */}

      <section
        aria-labelledby="emergency-assistance-heading"
        className="border-t border-slate-200/80 bg-slate-50 dark:border-slate-800/80 dark:bg-slate-900/40"
      >
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
          <div className="grid gap-5 md:grid-cols-[1fr_auto] md:items-center">
            <div className="flex items-start gap-3.5">
              <IconTile icon={PhoneCall} />

              <div className="min-w-0">
                <h2
                  id="emergency-assistance-heading"
                  className="text-sm font-semibold text-slate-950 dark:text-white sm:text-base"
                >
                  Know where to get real emergency assistance
                </h2>

                <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-[13.5px]">
                  Keep the appropriate local emergency contact information
                  available. Do not depend on app connectivity or notification
                  delivery when urgent help is required.
                </p>

                <Link
                  href="/emergency-disclaimer"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 transition-colors hover:text-teal-900 dark:text-teal-400 dark:hover:text-teal-300 sm:text-[13px]"
                >
                  Read emergency disclaimer
                  <ShieldCheck
                    className="h-3.5 w-3.5"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 md:justify-end">
              <Link
                href="/faq"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:border-teal-600 hover:text-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:text-teal-300"
              >
                Visit FAQs
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>

              <Link
                href="/contact"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:bg-teal-600 dark:hover:bg-teal-500 dark:focus-visible:ring-offset-slate-950"
              >
                Contact support
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}