
import type { Metadata } from "next";
import Link from "next/link";
import {
  Bullets,
  Compare,
  CtaBand,
  Faq,
  Page,
  Section,
  linkClass,
} from "@/components/public/ui";
import {
  ESSENTIALS_FREE,
  PLAN_LIMITS,
} from "@/components/public/site-info";
import { getPublicPlan } from "@/server/public-plan";

export const metadata: Metadata = {
  title: "Pricing and VIP Plans",
  description:
    "Essential safety is free for everyone. VIP raises limits and adds convenience.",
};

export const revalidate = 300;

export default async function PricingPage() {
  const plan = await getPublicPlan();

  const price = plan
    ? new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: plan.currency,
        maximumFractionDigits: 2,
      }).format(plan.amountPaise / 100)
    : null;

  const billing = plan
    ? plan.billingInterval === "one-time"
      ? "one-time payment"
      : `billed every ${plan.billingInterval}`
    : null;

  return (
    <Page
      eyebrow="Simple & transparent pricing"
      title="Safety comes first. Always."
      description="Start with essential safety at no cost. Upgrade to VIP when you need more capacity and convenience. Your essential safety features are never locked behind a subscription."
      actions={{
        primary: {
          label: "Get started free",
          href: "/download",
        },
        secondary: {
          label: "Compare plans",
          href: "#compare",
        },
      }}
    >
      {/* Plans */}
      <Section
        id="plans"
        title="Choose your plan"
        intro="Both plans include essential safety. Choose the capacity that suits your needs."
      >
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Free plan */}
          <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div>
              <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                Always free
              </span>

              <h3 className="mt-4 text-2xl font-bold text-slate-950 dark:text-white">
                Free
              </h3>

              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Essential protection for everyday use.
              </p>

              <p className="mt-5 text-4xl font-bold tracking-tight text-slate-950 dark:text-white">
                ₹0
                <span className="ml-2 text-sm font-normal text-slate-500">
                  forever
                </span>
              </p>
            </div>

            <div className="my-6 border-t border-slate-200 dark:border-slate-800" />

            <h4 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">
              Included features
            </h4>

            <Bullets items={ESSENTIALS_FREE} />

            <div className="mt-auto pt-7">
              <Link
                href="/download"
                className="flex min-h-11 w-full items-center justify-center rounded-lg border border-slate-300 px-5 text-sm font-semibold text-slate-900 transition hover:bg-slate-50 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800"
              >
                Start for free
              </Link>
            </div>
          </article>

          {/* VIP plan */}
          <article className="relative flex flex-col overflow-hidden rounded-2xl border-2 border-blue-600 bg-white p-6 shadow-md dark:border-blue-500 dark:bg-slate-900">
            <div className="absolute right-0 top-0 rounded-bl-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white">
              More capacity
            </div>

            <div>
              <span className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                VIP membership
              </span>

              <h3 className="mt-4 text-2xl font-bold text-slate-950 dark:text-white">
                {plan?.name ?? "VIP"}
              </h3>

              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                More flexibility and convenience for your safety network.
              </p>

              {plan && price ? (
                <p className="mt-5 text-4xl font-bold tracking-tight text-slate-950 dark:text-white">
                  {price}
                  <span className="ml-2 text-sm font-normal text-slate-500">
                    {billing}
                  </span>
                </p>
              ) : (
                <p className="mt-5 text-lg font-semibold text-blue-700 dark:text-blue-300">
                  Pricing coming soon
                </p>
              )}
            </div>

            <div className="my-6 border-t border-slate-200 dark:border-slate-800" />

            <h4 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">
              VIP benefits
            </h4>

            {plan ? (
              <Bullets items={plan.benefits} />
            ) : (
              <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
                VIP pricing will be published soon. All essential safety
                features remain free.
              </p>
            )}

            <div className="mt-auto pt-7">
              <Link
                href="/download"
                className="flex min-h-11 w-full items-center justify-center rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white transition hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Explore VIP in the app
              </Link>
            </div>
          </article>
        </div>
      </Section>

      {/* Comparison */}
      <Section id="compare" title="Compare Free and VIP" subtle>
        <p className="mb-5 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
          See exactly how the plans differ in capacity and additional
          convenience.
        </p>

        <Compare
          head={["Feature capacity", "Free", "VIP"]}
          rows={PLAN_LIMITS}
        />
      </Section>

      {/* Billing information */}
      <Section id="billing" title="Payments and account changes">
        <div className="grid gap-4 md:grid-cols-3">
          <article className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-semibold text-slate-900 dark:text-white">
              Secure payments
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Payments are handled by our payment provider. We do not store
              your card details.
            </p>
          </article>

          <article className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-semibold text-slate-900 dark:text-white">
              Cancellation and refunds
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Review the{" "}
              <Link href="/refund-policy" className={linkClass}>
                refund and cancellation policy
              </Link>{" "}
              for details.
            </p>
          </article>

          <article className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-semibold text-slate-900 dark:text-white">
              When VIP ends
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Your account returns to Free limits. Your data is retained,
              but usage above Free limits may be paused.
            </p>
          </article>
        </div>
      </Section>

      {/* FAQ */}
      <Section id="faq" title="Frequently asked questions" subtle narrow>
        <Faq
          items={[
            {
              q: "Is SOS really free?",
              a: "Yes. SOS, alerts to contacts, automatic organization alerts, crash and fall detection, check-ins and live location during an SOS are the same for everyone.",
            },
            {
              q: "What does VIP change?",
              a: "VIP provides higher limits for contacts, location shares, families and assistant messages, longer location shares, custom SOS messages and priority support.",
            },
            {
              q: "How do I pay for VIP?",
              a: "VIP payments are made through the app using our payment provider.",
            },
            {
              q: "Will essential safety stop working if VIP expires?",
              a: "No. Your account returns to Free limits, but essential safety features remain available.",
            },
          ]}
        />
      </Section>

      {/* Final CTA */}
      <CtaBand
        title="Start protecting what matters"
        text="Create your account, add trusted contacts and test your SOS countdown. You can start completely free."
        primary={{
          label: "Download HumanSafety",
          href: "/download",
        }}
        secondary={{
          label: "Contact us",
          href: "/contact",
        }}
      />
    </Page>
  );
}
