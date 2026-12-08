import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CircleHelp,
  ShieldCheck,
  Star,
} from "lucide-react";

import { PageHero } from "@/components/public/PageHero";
import { getPublicPlan } from "@/server/public-plan";

// -----------------------------------------------------------------------------
// SEO and caching
// -----------------------------------------------------------------------------

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Pricing and VIP Plans",
  description:
    "Explore HumanSafety's essential free safety capabilities and optional VIP plan. Review configured pricing and subscription details before purchasing.",
};

// -----------------------------------------------------------------------------
// Content
// -----------------------------------------------------------------------------

const freeFeatures = [
  "Essential emergency event tools",
  "Trusted contact management",
  "Basic family safety capabilities",
  "Essential safety check-ins",
  "Consent-based safety information sharing",
  "Access to essential safety guidance",
];

const pricingPrinciples = [
  {
    number: "01",
    title: "Essential safety stays accessible",
    description:
      "Core safety capabilities should not depend on purchasing a premium subscription.",
  },
  {
    number: "02",
    title: "Clear subscription terms",
    description:
      "Paid plans should clearly disclose the price, billing period, renewal and cancellation conditions.",
  },
  {
    number: "03",
    title: "No hidden charges",
    description:
      "Users should be able to review the cost, applicable taxes and payment conditions before making a purchase.",
  },
];

// -----------------------------------------------------------------------------
// Shared styles
// -----------------------------------------------------------------------------

const eyebrowClass =
  "text-xs font-semibold uppercase tracking-[0.12em] text-teal-700 dark:text-teal-400";

const headingClass =
  "mt-1.5 text-xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-2xl";

const mutedTextClass =
  "text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-sm";

const panelClass =
  "rounded-xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900/70";

const primaryButtonClass =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:bg-teal-600 dark:hover:bg-teal-500 dark:focus-visible:ring-offset-slate-950";

const secondaryButtonClass =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-teal-600 hover:text-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:text-teal-300 dark:focus-visible:ring-offset-slate-950";

// -----------------------------------------------------------------------------
// Reusable components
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
      <p className={eyebrowClass}>{eyebrow}</p>

      <h2 className={headingClass}>{title}</h2>

      {description && <p className={`mt-2 ${mutedTextClass}`}>{description}</p>}
    </div>
  );
}

function FeatureList({ items }: { items: string[] }) {
  return (
    <ul className="mt-4 space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5">
          <Check
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400"
            aria-hidden="true"
          />
          <span className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-[13px]">
            {item}
          </span>
        </li>
      ))}
    </ul>
  );
}

// -----------------------------------------------------------------------------
// Page
// -----------------------------------------------------------------------------

export default async function PricingPage() {
  const plan = await getPublicPlan();

  const price = plan
    ? new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: plan.currency,
        maximumFractionDigits: 2,
      }).format(plan.amountPaise / 100)
    : null;

  const billingLabel = plan
    ? plan.billingInterval === "one-time"
      ? "one-time payment"
      : `billed ${plan.billingInterval}`
    : null;

  const vipBenefits = plan?.benefits ?? [];

  return (
    <div className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* ------------------------------------------------------------------ */}
      {/* Hero */}
      {/* ------------------------------------------------------------------ */}

      <PageHero
        eyebrow="Plans & Pricing"
        title="Simple and transparent plans"
        description="HumanSafety is designed to keep essential safety capabilities accessible, with an optional VIP plan for additional benefits."
      />

      {/* ------------------------------------------------------------------ */}
      {/* Pricing plans */}
      {/* ------------------------------------------------------------------ */}

      <section
        aria-labelledby="pricing-plans-heading"
        className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-14"
      >
        <SectionHeading
          eyebrow="Plans and subscriptions"
          title="Choose what suits your needs"
          description="Start with essential safety capabilities. Review the optional VIP plan and its terms before making a purchase."
        />

        <div className="mt-7 grid items-stretch gap-5 md:grid-cols-2">
          {/* Free plan */}
          <article className={`${panelClass} flex flex-col p-5 sm:p-6`}>
            <div className="flex flex-1 flex-col">
              {/* Plan identity */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </div>

                <span className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  Core access
                </span>
              </div>

              <h3 className="mt-4 text-lg font-bold text-slate-950 dark:text-white">
                Free
              </h3>

              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Essential safety capabilities
              </p>

              {/* Price */}
              <div className="mt-5 flex items-baseline gap-2">
                <span className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                  ₹0
                </span>

                <span className="text-xs text-slate-500 dark:text-slate-400">
                  No paid subscription required
                </span>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-[13px]">
                Access essential HumanSafety capabilities without purchasing
                a premium subscription.
              </p>

              {/* Features */}
              <div className="my-5 h-px bg-slate-100 dark:bg-slate-800" />

              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                Included capabilities
              </p>

              <FeatureList items={freeFeatures} />
            </div>

            <Link
              href="/features"
              className={`${secondaryButtonClass} mt-7 w-full`}
            >
              Explore features
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </article>

          {/* VIP plan */}
          <article className="flex flex-col rounded-xl border border-teal-300/90 bg-[#f6faf8] p-5 dark:border-teal-800/70 dark:bg-slate-900 sm:p-6">
            <div className="flex flex-1 flex-col">
              {/* Plan identity */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                  <Star className="h-5 w-5" aria-hidden="true" />
                </div>

                <span className="rounded-md bg-teal-100 px-2.5 py-1 text-[11px] font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                  {plan ? "Configured plan" : "Optional"}
                </span>
              </div>

              <h3 className="mt-4 text-lg font-bold text-slate-950 dark:text-white">
                {plan?.name ?? "VIP"}
              </h3>

              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Optional premium plan
              </p>

              {/* Price */}
              <div className="mt-5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                  {price ?? "To be announced"}
                </span>

                {billingLabel && (
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {billingLabel}
                  </span>
                )}
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-[13px]">
                {plan
                  ? "Review the configured VIP benefits and billing details before purchasing through the app."
                  : "VIP pricing and benefits have not yet been published. The plan will be shown when its details are configured."}
              </p>

              {/* Benefits */}
              <div className="my-5 h-px bg-teal-200/70 dark:bg-slate-800" />

              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                {plan ? "VIP plan benefits" : "Details to be confirmed"}
              </p>

              {plan && vipBenefits.length > 0 ? (
                <FeatureList items={vipBenefits} />
              ) : (
                <div className="mt-3 rounded-lg border border-dashed border-teal-200 bg-white/70 p-3.5 dark:border-teal-900/70 dark:bg-slate-950/40">
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {plan
                      ? "VIP benefits have not been added to the public plan details yet."
                      : "The following information will be published before the plan becomes available for purchase."}
                  </p>

                  {!plan && (
                    <ul className="mt-3 space-y-2">
                      {[
                        "Premium feature details",
                        "Subscription billing interval",
                        "Renewal and cancellation terms",
                        "Payment and refund conditions",
                        "Applicable taxes and final payable amount",
                      ].map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400"
                        >
                          <span
                            className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-teal-600 dark:bg-teal-400"
                            aria-hidden="true"
                          />
                          {item}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* VIP availability */}
            <div className="mt-7 rounded-lg border border-teal-200/80 bg-white p-4 dark:border-teal-900/70 dark:bg-slate-950/70">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                {plan
                  ? "Review VIP details in the app"
                  : "VIP checkout is not available yet"}
              </p>

              <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {plan
                  ? "Check the current price, billing terms and available checkout options in the HumanSafety app before purchasing."
                  : "Checkout should only open after the plan price, benefits and payment configuration have been confirmed."}
              </p>

              {plan && (
                <Link
                  href="/download"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 transition-colors hover:text-teal-900 dark:text-teal-400 dark:hover:text-teal-300"
                >
                  Get the app
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>
          </article>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Pricing principles */}
      {/* ------------------------------------------------------------------ */}

      <section
        aria-labelledby="pricing-principles-heading"
        className="border-y border-slate-200/80 bg-slate-50 dark:border-slate-800/80 dark:bg-slate-900/40"
      >
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-14">
          <SectionHeading
            eyebrow="Our pricing approach"
            title="Pricing should always be clear"
            description="Users should understand what a plan includes and what they will pay before choosing a subscription."
          />

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {pricingPrinciples.map((item) => (
              <article
                key={item.number}
                className={`${panelClass} p-5 transition-colors hover:border-teal-200 dark:hover:border-teal-900`}
              >
                <span className="text-xs font-bold tracking-wider text-teal-700 dark:text-teal-400">
                  {item.number}
                </span>

                <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>

                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-[13px]">
                  {item.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* FAQ and contact */}
      {/* ------------------------------------------------------------------ */}

      <section
        aria-label="Pricing questions and support"
        className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12"
      >
        <div className={`${panelClass} p-5 sm:p-6`}>
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300">
                <CircleHelp className="h-5 w-5" aria-hidden="true" />
              </div>

              <div>
                <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                  Have questions about plans or payments?
                </h2>

                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Find answers to common questions or contact the HumanSafety
                  team for assistance.
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2.5">
              <Link href="/faq" className={secondaryButtonClass}>
                View FAQs
              </Link>

              <Link href="/contact" className={primaryButtonClass}>
                Contact us
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}