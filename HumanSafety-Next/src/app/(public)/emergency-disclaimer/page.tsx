import type { Metadata } from "next";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";

import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  MapPin,
  PhoneCall,
  ShieldAlert,
} from "lucide-react";

import { PageHero } from "@/components/public/PageHero";

// -----------------------------------------------------------------------------
// SEO
// -----------------------------------------------------------------------------

export const metadata: Metadata = {
  title: "Emergency Disclaimer",
  description:
    "Important information about HumanSafety emergency events, notification delivery, location sharing and limitations of emergency assistance.",
};

// -----------------------------------------------------------------------------
// Content
// -----------------------------------------------------------------------------

type Limitation = {
  icon: LucideIcon;
  title: string;
  description: string;
};

const primaryLimitations: Limitation[] = [
  {
    icon: BellRing,
    title: "SOS events and notifications",
    description:
      "Creating an SOS event or notification does not prove that a trusted contact, emergency service or other recipient has received, read or acted on it.",
  },
  {
    icon: MapPin,
    title: "Location information",
    description:
      "Location information may be unavailable, delayed, inaccurate or affected by device settings, connectivity, permissions and technical conditions.",
  },
  {
    icon: ShieldAlert,
    title: "Third-party organizations",
    description:
      "An organization listing or verification status does not guarantee that the organization is open, available, able to accept a request or capable of providing assistance.",
  },
];

const additionalLimitations = [
  {
    number: "01",
    title: "Network and device availability",
    description:
      "Features may fail or become unavailable because of connectivity problems, device restrictions, operating system settings, service outages or other technical issues.",
  },
  {
    number: "02",
    title: "AI-generated guidance",
    description:
      "AI-generated information may be incomplete or incorrect. It is not a substitute for qualified professional advice, official instructions or emergency services.",
  },
  {
    number: "03",
    title: "Notification status",
    description:
      "Queued, sent, delivered and acknowledged are distinct states. A status must not be interpreted as confirmation that assistance has been provided.",
  },
  {
    number: "04",
    title: "No guaranteed response time",
    description:
      "HumanSafety cannot guarantee the response time, availability or actions of another person, organization, communication provider or emergency service.",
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
      {eyebrow && <p className={eyebrowClass}>{eyebrow}</p>}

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
  variant?: "teal" | "red";
}) {
  const variantClass =
    variant === "red"
      ? "bg-white text-red-700 dark:bg-red-950/80 dark:text-red-400"
      : "bg-teal-50 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300";

  return (
    <div
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${variantClass}`}
    >
      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
    </div>
  );
}

function PrimaryLimitationCard({
  item,
}: {
  item: Limitation;
}) {
  const Icon = item.icon;

  return (
    <article
      className={`${cardClass} flex h-full flex-col p-5 transition-colors duration-200 hover:border-teal-300 dark:hover:border-teal-800 sm:p-6`}
    >
      <IconTile icon={Icon} />

      <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-slate-950 dark:text-white">
        {item.title}
      </h3>

      <p className={`mt-2 ${bodyTextClass}`}>{item.description}</p>
    </article>
  );
}

function AdditionalLimitationCard({
  item,
}: {
  item: (typeof additionalLimitations)[number];
}) {
  return (
    <article
      className={`${cardClass} flex items-start gap-3.5 p-4 transition-colors hover:border-teal-200 dark:hover:border-teal-900 sm:p-5`}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[11px] font-bold tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        {item.number}
      </span>

      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
          {item.title}
        </h3>

        <p className={`mt-1.5 ${bodyTextClass}`}>{item.description}</p>
      </div>
    </article>
  );
}

// -----------------------------------------------------------------------------
// Page
// -----------------------------------------------------------------------------

export default function EmergencyDisclaimerPage() {
  return (
    <div className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* ------------------------------------------------------------------ */}
      {/* Hero */}
      {/* ------------------------------------------------------------------ */}

      <PageHero
        eyebrow="Critical Safety Notice"
        title="Emergency disclaimer"
        description="Important limitations you should understand before relying on HumanSafety safety tools or notification features."
      />

      {/* ------------------------------------------------------------------ */}
      {/* Critical emergency warning */}
      {/* ------------------------------------------------------------------ */}

      <section
        aria-labelledby="emergency-warning-heading"
        className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-10"
      >
        <div className="rounded-xl border border-red-200 bg-red-50/80 p-4 dark:border-red-800/70 dark:bg-red-950/35 sm:p-5">
          <div className="flex items-start gap-3.5">
            <IconTile icon={AlertTriangle} variant="red" />

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="emergency-warning-heading"
                  className="text-sm font-bold text-red-950 dark:text-red-200 sm:text-base"
                >
                  Do not use HumanSafety as a substitute for emergency services
                </h2>

                <span className="rounded-md bg-red-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-800 dark:bg-red-900/60 dark:text-red-200">
                  Important
                </span>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-red-900 dark:text-red-200/85 sm:text-[13.5px]">
                If you or another person is in immediate danger, contact the
                appropriate emergency service in your location using an
                available calling method. Do not wait for an application
                notification, organization request or response from a trusted
                contact before seeking urgent assistance.
              </p>

              <p className="mt-3 flex items-center gap-2 text-xs font-medium text-red-800 dark:text-red-300">
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                Immediate safety and emergency assistance come first.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Main service limitations */}
      {/* ------------------------------------------------------------------ */}

      <section
        aria-labelledby="primary-limitations-heading"
        className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-14"
      >
        <SectionHeading
          eyebrow="Service limitations"
          title="What HumanSafety does not guarantee"
          description="HumanSafety provides digital information and coordination capabilities. Its operation may depend on internet access, device permissions, configured providers and third-party services."
        />

        <div className="mt-7 grid gap-4 md:grid-cols-3">
          {primaryLimitations.map((item) => (
            <PrimaryLimitationCard key={item.title} item={item} />
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Additional limitations */}
      {/* ------------------------------------------------------------------ */}

      <section
        aria-labelledby="additional-limitations-heading"
        className="border-y border-slate-200/80 bg-slate-50 dark:border-slate-800/80 dark:bg-slate-900/40"
      >
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-14">
          <SectionHeading
            eyebrow="Technical and operational limitations"
            title="Additional limitations"
            description="These conditions may affect the availability, accuracy or delivery of information through the platform."
          />

          <div className="mt-6 grid gap-3.5 md:grid-cols-2">
            {additionalLimitations.map((item) => (
              <AdditionalLimitationCard key={item.number} item={item} />
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Emergency contact reminder */}
      {/* ------------------------------------------------------------------ */}

      <section
        aria-labelledby="emergency-contact-heading"
        className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12"
      >
        <div className={`${cardClass} p-5 sm:p-6`}>
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3.5">
              <IconTile icon={PhoneCall} />

              <div className="min-w-0">
                <h2
                  id="emergency-contact-heading"
                  className="text-sm font-semibold text-slate-950 dark:text-white sm:text-base"
                >
                  Keep local emergency contact information available
                </h2>

                <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-[13.5px]">
                  Know how to contact the relevant emergency service in your
                  location without depending on this platform.
                </p>
              </div>
            </div>

            <Link
              href="/safety-guide"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:bg-teal-600 dark:hover:bg-teal-500 dark:focus-visible:ring-offset-slate-950"
            >
              Read safety guide
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}