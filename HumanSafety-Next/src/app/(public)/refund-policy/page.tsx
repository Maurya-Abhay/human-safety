
import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/components/public/site-info";
import {
  Bullets,
  ContactLines,
  DraftNotice,
  LegalSection,
  Page,
  Section,
  linkClass,
} from "@/components/public/ui";

export const metadata: Metadata = {
  title: "Refund and Cancellation Policy",
  description:
    "Learn how to cancel VIP, what happens after cancellation and how to request a refund.",
};

export default function RefundPolicyPage() {
  return (
    <Page
      eyebrow="Legal and policies"
      title="Refund and cancellation policy"
      description="Understand VIP cancellation, refunds and what happens to your account when your subscription ends."
    >
      <DraftNotice />

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">

        {/* Policy overview */}
        <div className="mb-8 grid gap-3 sm:grid-cols-2">
          <article className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900/60 dark:bg-blue-950/20">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              Essential safety
            </p>
            <h2 className="mt-2 text-lg font-bold text-slate-950 dark:text-white">
              Always free
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
              SOS, alerts, crash and fall detection, and safety check-ins
              remain available on the Free plan.
            </p>
          </article>

          <article className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#191f2c]">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Optional subscription
            </p>
            <h2 className="mt-2 text-lg font-bold text-slate-950 dark:text-white">
              VIP plan
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Cancel whenever you want. Your existing paid period remains
              active until it expires.
            </p>
          </article>
        </div>

        {/* Policy details */}
        <div className="space-y-7">

          <Section
            id="cancellation"
            title="Cancellation and account access"
            intro="You remain in control of your subscription."
          >
            <LegalSection id="cancel" title="1. Cancelling VIP">
              <p>
                You can cancel VIP at any time. When you cancel, VIP stays
                active until the end of the period you already paid for.
                After that, your account automatically returns to Free.
                Cancelling does not delete your account or personal data.
              </p>
            </LegalSection>
          </Section>

          <Section
            id="after"
            title="After your VIP subscription ends"
            subtle
          >
            <LegalSection id="after-details" title="2. What changes after VIP ends">
              <Bullets
                items={[
                  "SOS, alerts, crash and fall detection, and safety check-ins continue working.",
                  "Your account returns to Free limits, including 10 trusted contacts and location shares of up to 24 hours.",
                  "Features or activity exceeding Free limits may be paused.",
                  "Your existing data is not deleted simply because your VIP subscription ends.",
                ]}
              />
            </LegalSection>
          </Section>

          <Section
            id="refunds"
            title="Refund requests"
            intro="Contact our support team if you believe a payment should be refunded."
          >
            <LegalSection id="refund-details" title="3. How to request a refund">
              <p>
                To request a refund,{" "}
                <Link href="/contact" className={linkClass}>
                  contact our support team
                </Link>{" "}
                with your registered phone number and relevant payment
                details. We will review your request and communicate
                the outcome.
              </p>

              {SITE.refundTerms && (
                <p className="mt-3">{SITE.refundTerms}</p>
              )}
            </LegalSection>
          </Section>

          <Section
            id="payments"
            title="Payment issues"
            subtle
          >
            <LegalSection
              id="failed"
              title="4. Failed or duplicate payments"
            >
              <p>
                If you were charged but VIP did not activate, or if you
                were charged more than once, please contact us. We will
                check the transaction with our payment provider and
                investigate the issue.
              </p>
            </LegalSection>
          </Section>

          <Section
            id="support"
            title="Need help?"
          >
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#191f2c]">
              <h3 className="font-semibold text-slate-950 dark:text-white">
                Contact HumanSafety support
              </h3>
              <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">
                For cancellation questions, payment issues or refund
                requests, get in touch with our team.
              </p>

              <div className="mt-4">
                <ContactLines />
              </div>

              <Link
                href="/contact"
                className="mt-5 inline-flex items-center justify-center rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Contact support
              </Link>
            </div>
          </Section>

        </div>

        {/* Related policies */}
        <div className="mt-8 border-t border-slate-200 pt-5 dark:border-slate-800">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Related information
          </p>

          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <Link href="/pricing" className={linkClass}>
              Pricing and VIP plans
            </Link>
            <Link href="/terms" className={linkClass}>
              Terms of use
            </Link>
            <Link href="/privacy-policy" className={linkClass}>
              Privacy policy
            </Link>
            <Link href="/contact" className={linkClass}>
              Contact us
            </Link>
          </div>
        </div>

      </div>
    </Page>
  );
}
