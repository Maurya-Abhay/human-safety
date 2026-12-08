import type { Metadata } from "next";
import Link from "next/link";

import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  ShieldCheck,
} from "lucide-react";

import { PageHero } from "@/components/public/PageHero";
import { OrganizationApplicationForm } from "@/components/public/OrganizationApplicationForm";
import { OrganizationApplicationStatusForm } from "@/components/public/OrganizationApplicationStatusForm";

// -----------------------------------------------------------------------------
// SEO
// -----------------------------------------------------------------------------

export const metadata: Metadata = {
  title: "Organizations",
  description:
    "Apply to have your hospital, ambulance service or support organization reviewed for potential inclusion in the HumanSafety network.",
};

// -----------------------------------------------------------------------------
// Page content
// -----------------------------------------------------------------------------

const eligibleTypes = [
  "Hospitals and clinics",
  "Ambulance service providers",
  "Police or public help desks",
  "Relevant community support organizations",
  "Other eligible support service providers",
];

const applicationRequirements = [
  "Provide accurate organization and contact information.",
  "Describe the services your organization offers.",
  "Provide information that can support the verification process.",
  "Respond to any additional verification requests.",
];

const applicationStages = [
  {
    number: "01",
    title: "Verify and apply",
    description:
      "Verify your phone number, use or create your HumanSafety account password, and submit your organization's details.",
  },
  {
    number: "02",
    title: "Internal review",
    description:
      "The HumanSafety review team assesses the submitted information and may request additional details or clarification.",
  },
  {
    number: "03",
    title: "Verification decision",
    description:
      "Use your application receipt to check its status. After approval, sign in to the mobile app using the same verified phone number and account password.",
  },
];

// -----------------------------------------------------------------------------
// Reusable styles
// -----------------------------------------------------------------------------

const sectionEyebrowClass =
  "text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400";

const bodyTextClass =
  "text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-[15px]";

const smallTextClass =
  "text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-[13px]";

const panelClass =
  "rounded-xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900/70";

const iconTileClass =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300";

// -----------------------------------------------------------------------------
// Reusable UI
// -----------------------------------------------------------------------------

function SectionHeading({
  eyebrow,
  title,
  description,
  centered = false,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  centered?: boolean;
}) {
  return (
    <div className={centered ? "mx-auto max-w-xl text-center" : "max-w-xl"}>
      <p className={sectionEyebrowClass}>{eyebrow}</p>

      <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-2xl">
        {title}
      </h2>

      {description && (
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-sm">
          {description}
        </p>
      )}
    </div>
  );
}

function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="mt-4 space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5">
          <CheckCircle2
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400"
            aria-hidden="true"
          />

          <span className={smallTextClass}>{item}</span>
        </li>
      ))}
    </ul>
  );
}

// -----------------------------------------------------------------------------
// Page
// -----------------------------------------------------------------------------

export default function OrganizationsPage() {
  return (
    <div className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Hero */}
      <PageHero
        eyebrow="Partner Network"
        title="Connect your organization with HumanSafety"
        description="Hospitals, ambulance providers and other relevant support organizations can submit their information for review and potential inclusion in the HumanSafety network."
      />

      {/* Introduction */}
      <section
        aria-labelledby="organization-intro-heading"
        className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-14"
      >
        <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start lg:gap-12">
          <div>
            <p className={sectionEyebrowClass}>Organization partnerships</p>

            <h2
              id="organization-intro-heading"
              className="mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-[1.75rem]"
            >
              Responsible participation starts with accurate information.
            </h2>

            <div className="mt-3 space-y-2.5">
              <p className={bodyTextClass}>
                HumanSafety aims to build a network of relevant support
                organizations with clear information about their identity,
                services and contact details.
              </p>

              <p className={bodyTextClass}>
                Submitting an application does not automatically verify an
                organization, publish its listing or confirm that it is
                available to respond to a request.
              </p>
            </div>
          </div>

          {/* Eligible organizations */}
          <div
            className={`${panelClass} bg-slate-50 p-5 dark:bg-slate-900/60 sm:p-6`}
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-teal-700 dark:bg-slate-900 dark:text-teal-400">
              <Building2 className="h-4 w-4" aria-hidden="true" />
            </div>

            <h3 className="mt-3.5 text-sm font-semibold text-slate-950 dark:text-white">
              Who can apply?
            </h3>

            <CheckList items={eligibleTypes} />
          </div>
        </div>
      </section>

      {/* Application process */}
      <section
        aria-labelledby="application-process-heading"
        className="border-y border-slate-200/80 bg-slate-50 dark:border-slate-800/80 dark:bg-slate-900/40"
      >
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <SectionHeading
            eyebrow="Application process"
            title="What happens after you apply?"
          />

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {applicationStages.map((stage) => (
              <article
                key={stage.number}
                className={`${panelClass} p-5 transition-colors hover:border-teal-200 dark:hover:border-teal-900`}
              >
                <span className="inline-flex rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold tracking-wider text-teal-800 dark:bg-teal-950/80 dark:text-teal-300">
                  STEP {stage.number}
                </span>

                <h3 className="mt-3 text-[15px] font-semibold text-slate-900 dark:text-white">
                  {stage.title}
                </h3>

                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-[13.5px]">
                  {stage.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Requirements and verification information */}
      <section
        aria-label="Application requirements and verification information"
        className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-14"
      >
        <div className="grid gap-6 md:grid-cols-2 md:gap-8">
          {/* Requirements */}
          <article className={`${panelClass} p-5 sm:p-6`}>
            <div className={iconTileClass}>
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            </div>

            <h2 className="mt-3.5 text-base font-bold text-slate-950 dark:text-white">
              Before submitting your application
            </h2>

            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-[13.5px]">
              Review these requirements before providing your organization&apos;s
              information.
            </p>

            <CheckList items={applicationRequirements} />
          </article>

          {/* Verification disclaimer */}
          <article className="rounded-xl border border-teal-200/90 bg-[#f6faf8] p-5 dark:border-teal-800/70 dark:bg-slate-900 sm:p-6">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-teal-700 dark:bg-teal-950/80 dark:text-teal-300">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>

            <h2 className="mt-3.5 text-base font-bold text-slate-950 dark:text-white">
              Verification and service availability
            </h2>

            <div className="mt-1.5 space-y-2.5">
              <p className={smallTextClass}>
                Verification is an administrative review of the information
                submitted by an organization. It is not a guarantee of
                professional quality, real-time availability, service capacity
                or emergency response.
              </p>

              <p className={smallTextClass}>
                In an immediate emergency, contact the appropriate local
                emergency service rather than relying on an organization
                listing or application review.
              </p>
            </div>

            <Link
              href="/emergency-disclaimer"
              className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 transition-colors hover:text-teal-900 dark:text-teal-400 dark:hover:text-teal-300 sm:text-[13px]"
            >
              Read emergency disclaimer
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </article>
        </div>
      </section>

      {/* Existing application status */}
      <section
        id="application-status"
        aria-labelledby="application-status-heading"
        className="scroll-mt-24 border-t border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-slate-950"
      >
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <SectionHeading
            centered
            eyebrow="Existing application"
            title="Check your application status"
            description="Enter the reference and one-time status code from your downloadable receipt. The status form can also be prefilled after you submit your application."
          />

          <div className="mx-auto mt-6 max-w-3xl rounded-xl border border-slate-200/90 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60 sm:p-6">
            <OrganizationApplicationStatusForm />
          </div>
        </div>
      </section>

      {/* New organization application */}
      <section
        id="apply"
        aria-labelledby="organization-application-heading"
        className="scroll-mt-24 border-t border-slate-200/80 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40"
      >
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-14">
          <SectionHeading
            centered
            eyebrow="Get started"
            title="Organization application"
            description="Verify your phone and use the same password as your HumanSafety account. New applicants can create their account here; approval is still subject to review."
          />

          <div className="mx-auto mt-7 max-w-3xl rounded-xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
            {/* Form heading */}
            <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className={iconTileClass}>
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
              </div>

              <div className="min-w-0">
                <h3
                  id="organization-application-heading"
                  className="text-sm font-semibold text-slate-950 dark:text-white"
                >
                  Organization application
                </h3>

                <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Complete your personal details, organization information,
                  review and receipt in four steps.
                </p>
              </div>
            </div>

            <OrganizationApplicationForm />
          </div>
        </div>
      </section>
    </div>
  );
}