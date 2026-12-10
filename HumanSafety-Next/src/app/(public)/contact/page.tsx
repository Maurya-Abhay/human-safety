import type { Metadata } from "next";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";

import {
  AlertTriangle,
  ArrowRight,
  ClipboardList,
  Mail,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";

import { PageHero } from "@/components/public/PageHero";
import { ContactForm } from "@/components/public/ContactForm";

// -----------------------------------------------------------------------------
// SEO
// -----------------------------------------------------------------------------

export const metadata: Metadata = {
  title: "Contact HumanSafety",
  description:
    "Contact the HumanSafety team for general enquiries, organization partnerships and platform-related questions.",
};

// -----------------------------------------------------------------------------
// Page content
// -----------------------------------------------------------------------------

type EnquiryType = {
  icon: LucideIcon;
  title: string;
  description: string;
};

const enquiryTypes: EnquiryType[] = [
  {
    icon: MessageSquare,
    title: "General enquiries",
    description:
      "Questions about HumanSafety, its purpose or the information available on this website.",
  },
  {
    icon: ClipboardList,
    title: "Organization applications",
    description:
      "Questions about organization submissions and the internal review process.",
  },
  {
    icon: ShieldCheck,
    title: "Privacy and platform concerns",
    description:
      "Questions about personal information, website privacy or responsible platform use.",
  },
];

// -----------------------------------------------------------------------------
// Shared styles
// -----------------------------------------------------------------------------

const eyebrowClass =
  "text-xs font-semibold uppercase tracking-[0.12em] text-teal-700 dark:text-teal-400";

const bodyTextClass =
  "text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-[13.5px]";

const cardClass =
  "rounded-xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900/70";

// -----------------------------------------------------------------------------
// Reusable components
// -----------------------------------------------------------------------------

function IconTile({
  icon: Icon,
  variant = "teal",
}: {
  icon: LucideIcon;
  variant?: "teal" | "amber";
}) {
  const variantClass =
    variant === "amber"
      ? "bg-white text-amber-700 dark:bg-amber-950/80 dark:text-amber-400"
      : "bg-teal-50 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300";

  return (
    <div
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${variantClass}`}
    >
      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
    </div>
  );
}

function EnquiryCard({ item }: { item: EnquiryType }) {
  const Icon = item.icon;

  return (
    <article
      className={`${cardClass} flex items-start gap-3.5 p-4 transition-colors duration-200 hover:border-teal-300 dark:hover:border-teal-800`}
    >
      <IconTile icon={Icon} />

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

export default function ContactPage() {
  return (
    <div className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* ------------------------------------------------------------------ */}
      {/* Hero */}
      {/* ------------------------------------------------------------------ */}

      <PageHero
        eyebrow="Support & Enquiries"
        title="Contact HumanSafety"
        description="Send a message for general enquiries, organization partnerships or questions about the platform. Provide only the information needed to help us understand your request."
      />

      {/* ------------------------------------------------------------------ */}
      {/* Contact content */}
      {/* ------------------------------------------------------------------ */}

      <section
        aria-label="Contact information and enquiry form"
        className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-14"
      >
        <div className="grid items-start gap-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-10">
          {/* -------------------------------------------------------------- */}
          {/* Contact information */}
          {/* -------------------------------------------------------------- */}

          <aside className="space-y-5">
            {/* Introduction */}
            <div>
              <p className={eyebrowClass}>Get in touch</p>

              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-[1.75rem]">
                How can we help?
              </h2>

              <p className={`mt-2 ${bodyTextClass}`}>
                Choose the most relevant enquiry category and share a clear
                message. Avoid including sensitive account or personal
                information in a general enquiry.
              </p>
            </div>

            {/* Enquiry categories */}
            <div>
              <p className="mb-3 text-xs font-semibold text-slate-800 dark:text-slate-200">
                Enquiry categories
              </p>

              <div className="space-y-3">
                {enquiryTypes.map((item) => (
                  <EnquiryCard key={item.title} item={item} />
                ))}
              </div>
            </div>

            {/* Emergency notice */}
            <div className="rounded-xl border border-amber-200/90 bg-amber-50/80 p-4 dark:border-amber-800/60 dark:bg-amber-950/30 sm:p-5">
              <div className="flex items-start gap-3">
                <IconTile icon={AlertTriangle} variant="amber" />

                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-950 dark:text-amber-100">
                    Not for emergencies
                  </h3>

                  <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-amber-200/80 sm:text-[13px]">
                    This contact form is not monitored as an emergency dispatch
                    channel. Contact the appropriate local emergency service
                    for immediate assistance.
                  </p>

                  <Link
                    href="/emergency-disclaimer"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 transition-colors hover:text-amber-950 dark:text-amber-300 dark:hover:text-amber-100"
                  >
                    Read emergency information
                    <ArrowRight
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </div>
            </div>

            {/* Privacy reminder */}
            <div className="flex items-start gap-2.5 px-1">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400"
                aria-hidden="true"
              />

              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                For your privacy, do not include passwords, OTPs, recovery
                codes or unnecessary sensitive personal details in your
                message.
              </p>
            </div>
          </aside>

          {/* -------------------------------------------------------------- */}
          {/* Contact form */}
          {/* -------------------------------------------------------------- */}

          <section
            aria-labelledby="contact-form-heading"
            className={`${cardClass} overflow-hidden shadow-sm`}
          >
            {/* Form header */}
            <div className="border-b border-slate-100 px-5 py-5 dark:border-slate-800 sm:px-6">
              <div className="flex items-start gap-3.5">
                <IconTile icon={Mail} />

                <div className="min-w-0">
                  <p className={eyebrowClass}>Send an enquiry</p>

                  <h2
                    id="contact-form-heading"
                    className="mt-1 text-lg font-bold tracking-tight text-slate-950 dark:text-white sm:text-xl"
                  >
                    Send us a message
                  </h2>

                  <p className={`mt-1.5 ${bodyTextClass}`}>
                    Complete the form below with the details of your enquiry.
                    Required fields must be filled in before submission.
                  </p>
                </div>
              </div>
            </div>

            {/* Form body */}
            <div className="p-5 sm:p-6">
              <ContactForm />
            </div>
          </section>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Closing support information */}
      {/* ------------------------------------------------------------------ */}

      <section className="border-t border-slate-200/80 bg-slate-50 dark:border-slate-800/80 dark:bg-slate-900/40">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                Need to understand the platform first?
              </h2>

              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Browse the frequently asked questions for more information
                about HumanSafety.
              </p>
            </div>

            <Link
              href="/faq"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:border-teal-600 hover:text-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:text-teal-300"
            >
              Visit FAQs
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}