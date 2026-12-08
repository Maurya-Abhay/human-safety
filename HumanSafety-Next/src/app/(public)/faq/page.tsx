import type { Metadata } from "next";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";

import {
  AlertTriangle,
  ArrowRight,
  Building2,
  ChevronDown,
  CircleHelp,
  CreditCard,
  LockKeyhole,
  ShieldCheck,
  Users,
} from "lucide-react";

import { PageHero } from "@/components/public/PageHero";

// -----------------------------------------------------------------------------
// SEO
// -----------------------------------------------------------------------------

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description:
    "Find answers about HumanSafety emergency events, privacy, location sharing, family permissions, organizations and VIP plans.",
};

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

type FAQItem = {
  question: string;
  answer: string;
};

type FAQGroup = {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  questions: FAQItem[];
};

// -----------------------------------------------------------------------------
// FAQ content
// -----------------------------------------------------------------------------

const faqGroups: FAQGroup[] = [
  {
    id: "emergency",
    title: "Emergency and safety",
    description:
      "Understand SOS events, notifications and the limitations of emergency-related features.",
    icon: ShieldCheck,
    questions: [
      {
        question: "Does HumanSafety dispatch emergency services?",
        answer:
          "No. HumanSafety is not a police, ambulance or emergency dispatch service. For immediate assistance, contact the appropriate emergency service in your location.",
      },
      {
        question: "Does creating an SOS mean help is on the way?",
        answer:
          "No. Creating an emergency event records an event and initiates only the notification workflows that are actually configured and available. It does not prove that emergency services have been contacted or that help is on the way.",
      },
      {
        question: "What happens when an emergency notification is sent?",
        answer:
          "The available status depends on the notification channel. Queued, sent, delivered and acknowledged are different stages. A sent notification does not mean the recipient has read it or acted on it.",
      },
      {
        question: "What should I do if the internet is unavailable?",
        answer:
          "Network-dependent features may not work without connectivity. Do not wait for an application notification during an immediate emergency. Use your device's available calling options and contact local emergency services where possible.",
      },
    ],
  },
  {
    id: "privacy",
    title: "Privacy and family permissions",
    description:
      "Learn about trusted contacts, location sharing, consent and account security.",
    icon: LockKeyhole,
    questions: [
      {
        question: "Can family membership automatically share location?",
        answer:
          "No. Family membership should not automatically grant another member access to someone's location. Location sharing requires its own applicable consent and authorization.",
      },
      {
        question: "Can I control who receives my safety updates?",
        answer:
          "The intended system design allows users to manage trusted contacts and applicable sharing permissions. The actual options depend on the feature and its availability.",
      },
      {
        question: "Is location sharing permanent?",
        answer:
          "Location sharing should be purpose-specific and subject to the applicable duration and revocation controls. Review the sharing settings before starting a share.",
      },
      {
        question: "How should I protect my account?",
        answer:
          "Use a strong, unique password. Never share OTPs or account recovery codes, and review your account security and privacy settings periodically.",
      },
    ],
  },
  {
    id: "organizations",
    title: "Organizations and platform features",
    description:
      "Find out how organization applications, verification and AI-generated guidance work.",
    icon: Building2,
    questions: [
      {
        question: "Can an organization apply to join HumanSafety?",
        answer:
          "Eligible organizations can submit their information for internal review using the organization application form. Submission does not automatically result in approval or publication.",
      },
      {
        question: "Does organization verification guarantee availability?",
        answer:
          "No. Verification is an administrative review of submitted information. It does not guarantee that an organization is open, available, capable of accepting a request or able to respond to an emergency.",
      },
      {
        question: "Does the AI safety assistant replace professional advice?",
        answer:
          "No. AI-generated information is informational and may be incomplete or incorrect. It is not a replacement for emergency services, qualified professionals or official instructions.",
      },
    ],
  },
  {
    id: "pricing",
    title: "Pricing and subscriptions",
    description:
      "Understand the free access approach and the current status of optional VIP plans.",
    icon: CreditCard,
    questions: [
      {
        question: "Will essential safety features remain free?",
        answer:
          "The product's pricing approach is designed to keep essential safety capabilities accessible. The exact feature allocation will be communicated in the published plan details.",
      },
      {
        question: "Is the proposed VIP price final?",
        answer:
          "Not yet. VIP is optional and checkout opens only after the price, billing interval, benefits, taxes and subscription terms are finalized. Safety features are never locked behind payment.",
      },
      {
        question: "How can I manage or cancel a VIP subscription?",
        answer:
          "Subscription management and cancellation instructions will be provided when the paid subscription system and its terms are officially enabled.",
      },
    ],
  },
];

// -----------------------------------------------------------------------------
// Shared styles
// -----------------------------------------------------------------------------

const eyebrowClass =
  "text-xs font-semibold uppercase tracking-[0.12em] text-teal-700 dark:text-teal-400";

const sectionTitleClass =
  "text-xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-2xl";

const mutedTextClass =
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

      <h2 className={`mt-2 ${sectionTitleClass}`}>{title}</h2>

      {description && <p className={`mt-2 ${mutedTextClass}`}>{description}</p>}
    </div>
  );
}

function FAQCategoryLink({
  group,
  index,
}: {
  group: FAQGroup;
  index: number;
}) {
  const Icon = group.icon;

  return (
    <Link
      href={`#faq-${group.id}`}
      className="group flex items-center gap-3 rounded-lg border border-slate-200/80 bg-white px-3.5 py-3 transition-colors hover:border-teal-300 hover:bg-teal-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-teal-800 dark:hover:bg-teal-950/20"
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-colors group-hover:bg-teal-100 group-hover:text-teal-800 dark:bg-slate-800 dark:text-slate-300 dark:group-hover:bg-teal-950 dark:group-hover:text-teal-300">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </div>

      <span className="min-w-0 flex-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
        {group.title}
      </span>

      <span className="text-[10px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
        {String(index + 1).padStart(2, "0")}
      </span>
    </Link>
  );
}

function FAQAccordion({
  item,
  index,
  groupId,
}: {
  item: FAQItem;
  index: number;
  groupId: string;
}) {
  return (
    <details
      id={`${groupId}-question-${index + 1}`}
      className="group rounded-xl border border-slate-200/90 bg-white transition-colors duration-200 open:border-teal-300 open:shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:open:border-teal-800 motion-reduce:transition-none"
    >
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-500 sm:px-5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[10px] font-bold tabular-nums text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          {String(index + 1).padStart(2, "0")}
        </span>

        <span className="min-w-0 flex-1 text-[13px] font-semibold leading-relaxed text-slate-900 dark:text-slate-100 sm:text-sm">
          {item.question}
        </span>

        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-400 transition-colors group-open:bg-teal-50 group-open:text-teal-700 dark:bg-slate-800/80 dark:text-slate-400 dark:group-open:bg-teal-950 dark:group-open:text-teal-300">
          <ChevronDown
            className="h-4 w-4 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </span>
      </summary>

      <div className="border-t border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5 sm:pl-[3.75rem]">
        <p className="max-w-3xl text-xs leading-[1.8] text-slate-600 dark:text-slate-300 sm:text-[13.5px]">
          {item.answer}
        </p>
      </div>
    </details>
  );
}

function FAQGroupSection({
  group,
  index,
}: {
  group: FAQGroup;
  index: number;
}) {
  const Icon = group.icon;

  return (
    <section
      id={`faq-${group.id}`}
      aria-labelledby={`faq-heading-${group.id}`}
      className="scroll-mt-28"
    >
      {/* Category heading */}
      <div className="mb-4 flex items-start gap-3">
        <IconTile icon={Icon} />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold tracking-wider text-teal-700 dark:text-teal-400">
              CATEGORY {String(index + 1).padStart(2, "0")}
            </span>

            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              {group.questions.length}{" "}
              {group.questions.length === 1 ? "question" : "questions"}
            </span>
          </div>

          <h2
            id={`faq-heading-${group.id}`}
            className="mt-1 text-base font-bold tracking-tight text-slate-950 dark:text-white sm:text-lg"
          >
            {group.title}
          </h2>

          <p className={`mt-1 ${mutedTextClass}`}>{group.description}</p>
        </div>
      </div>

      {/* Questions */}
      <div className="space-y-2.5">
        {group.questions.map((item, questionIndex) => (
          <FAQAccordion
            key={item.question}
            item={item}
            index={questionIndex}
            groupId={group.id}
          />
        ))}
      </div>
    </section>
  );
}

// -----------------------------------------------------------------------------
// Page
// -----------------------------------------------------------------------------

export default function FAQPage() {
  const totalQuestions = faqGroups.reduce(
    (total, group) => total + group.questions.length,
    0,
  );

  return (
    <div className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* ------------------------------------------------------------------ */}
      {/* Hero */}
      {/* ------------------------------------------------------------------ */}

      <PageHero
        eyebrow="Help & Answers"
        title="Frequently asked questions"
        description="Find clear information about emergency events, privacy, family permissions, organization applications and HumanSafety plans."
      />

      {/* ------------------------------------------------------------------ */}
      {/* FAQ content */}
      {/* ------------------------------------------------------------------ */}

      <section
        aria-label="Frequently asked questions"
        className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14"
      >
        {/* -------------------------------------------------------------- */}
        {/* Important emergency information */}
        {/* -------------------------------------------------------------- */}

        <div className="rounded-xl border border-amber-200/90 bg-amber-50/80 p-4 dark:border-amber-800/60 dark:bg-amber-950/30 sm:p-5">
          <div className="flex items-start gap-3.5">
            <IconTile icon={AlertTriangle} variant="amber" />

            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-950 dark:text-amber-100">
                Need information about an urgent situation?
              </h2>

              <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-amber-200/80 sm:text-[13.5px]">
                FAQs are general product information, not emergency
                instructions. Contact the appropriate local emergency service
                when immediate assistance is needed.
              </p>

              <Link
                href="/emergency-disclaimer"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 transition-colors hover:text-amber-950 dark:text-amber-300 dark:hover:text-amber-100"
              >
                Read emergency disclaimer
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* -------------------------------------------------------------- */}
        {/* FAQ overview and category navigation */}
        {/* -------------------------------------------------------------- */}

        <div className="mt-9">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className={eyebrowClass}>Browse by topic</p>

              <h2 className={`mt-1.5 ${sectionTitleClass}`}>
                Find the information you need
              </h2>

              <p className={`mt-1.5 ${mutedTextClass}`}>
                Choose a category to jump directly to its questions.
              </p>
            </div>

            <span className="inline-flex w-fit items-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              {totalQuestions} answers across {faqGroups.length} topics
            </span>
          </div>

          <nav
            aria-label="FAQ categories"
            className="mt-5 grid gap-2.5 sm:grid-cols-2"
          >
            {faqGroups.map((group, index) => (
              <FAQCategoryLink
                key={group.id}
                group={group}
                index={index}
              />
            ))}
          </nav>
        </div>

        {/* -------------------------------------------------------------- */}
        {/* Questions by category */}
        {/* -------------------------------------------------------------- */}

        <div className="mt-12 space-y-10 sm:mt-14 sm:space-y-12">
          {faqGroups.map((group, index) => (
            <FAQGroupSection
              key={group.id}
              group={group}
              index={index}
            />
          ))}
        </div>

        {/* -------------------------------------------------------------- */}
        {/* Bottom information */}
        {/* -------------------------------------------------------------- */}

        <div className="mt-12 rounded-xl border border-slate-200/90 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/50 sm:mt-14 sm:p-5">
          <div className="flex items-start gap-3">
            <IconTile icon={CircleHelp} />

            <div>
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                Couldn&apos;t find your answer?
              </h2>

              <p className={`mt-1 ${mutedTextClass}`}>
                Visit the relevant platform information page or contact the
                HumanSafety team for general questions.
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  href="/safety-guide"
                  className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:border-teal-500 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:text-teal-300"
                >
                  Safety guide
                </Link>

                <Link
                  href="/contact"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  Contact us
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Closing CTA */}
      {/* ------------------------------------------------------------------ */}

      <section className="border-t border-slate-200/80 bg-slate-50 dark:border-slate-800/80 dark:bg-slate-900/40">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-10 sm:px-6 sm:py-12 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <p className={eyebrowClass}>HumanSafety support</p>

            <h2 className="mt-1.5 text-lg font-bold tracking-tight text-slate-950 dark:text-white sm:text-xl">
              Still have a question?
            </h2>

            <p className={`mt-1.5 ${mutedTextClass}`}>
              Send the team a message for general enquiries, organization
              application questions or platform-related concerns.
            </p>
          </div>

          <Link
            href="/contact"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:bg-teal-600 dark:hover:bg-teal-500 dark:focus-visible:ring-offset-slate-950"
          >
            Contact HumanSafety
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}