
import type { Metadata } from "next";
import Link from "next/link";
import {
  Bullets,
  Callout,
  ContactLines,
  Page,
  Section,
  Steps,
  linkClass,
} from "@/components/public/ui";

export const metadata: Metadata = {
  title: "Delete Your Account and Data",
  description:
    "Learn how to delete your HumanSafety account, what information is removed and which records may be retained.",
};

export default function DeleteAccountPage() {
  return (
    <Page
      eyebrow="Privacy and data"
      title="Delete your account and data"
      description="You are in control of your information. Request account deletion whenever you decide to leave HumanSafety."
    >
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">

        {/* Important notice */}
        <div className="mb-7 rounded-xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900/60 dark:bg-blue-950/20">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
              <span className="text-lg">i</span>
            </span>
            <div>
              <h2 className="text-sm font-semibold text-blue-950 dark:text-blue-200">
                Your privacy matters
              </h2>
              <p className="mt-1 text-sm leading-6 text-blue-900/80 dark:text-blue-200/80">
                You can request deletion through the app or by contacting
                our support team. We will confirm receipt and completion
                of your request.
              </p>
            </div>
          </div>
        </div>

        {/* Deletion process */}
        <Section
          id="steps"
          title="How to delete your account"
          intro="Follow these three steps to submit and complete your request."
        >
          <Steps
            items={[
              {
                title: "Request deletion in the app",
                text: "Open the privacy options and submit an account deletion request. You may be asked to confirm your identity using your password.",
              },
              {
                title: "Contact support if needed",
                text: "If you cannot access the app, contact us using your registered phone number or email and request account deletion.",
              },
              {
                title: "Receive confirmation",
                text: "We will confirm when your request is received and notify you when the deletion process is complete.",
              },
            ]}
          />

          <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#191f2c]">
            <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
              Need help with your request?
            </h3>
            <ContactLines privacy />
          </div>
        </Section>

        {/* Data removed */}
        <Section
          id="removed"
          title="Information we delete"
          subtle
          intro="The following account information is removed as part of the deletion process."
        >
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#191f2c]">
            <Bullets
              items={[
                "Your account profile and personal information.",
                "Trusted contacts and their associated account settings.",
                "Safety check-ins and family settings.",
                "Active location shares and associated sharing information.",
                "Safety assistant conversations.",
                "Sign-in sessions and registered devices.",
              ]}
            />
          </div>
        </Section>

        {/* Data retention */}
        <Section
          id="retained"
          title="Information we may retain"
          intro="Some records may need to be retained for legal, security or compliance purposes."
        >
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#191f2c]">
            <Bullets
              items={[
                "Payment and transaction records where legally required.",
                "Security and audit logs, generally retained for about 2 years.",
                "Information needed to investigate misuse, fraud or legal claims.",
                "Other people's information, such as responses submitted by contacts, which is not part of your account data.",
              ]}
            />
            <p className="mt-4 border-t border-slate-100 pt-3 text-sm leading-6 text-slate-600 dark:border-slate-700 dark:text-slate-400">
              For more details, read our{" "}
              <Link href="/privacy-policy" className={linkClass}>
                Privacy Policy
              </Link>
              , including its data retention periods.
            </p>
          </div>
        </Section>

        {/* Export warning */}
        <Section id="export" title="Before you delete" subtle>
          <Callout title="Download a copy of your data first">
            <p>
              If you want to keep a copy of your information, export your
              data from the app before submitting your deletion request.
              Account deletion cannot be undone.
            </p>
          </Callout>
        </Section>

        {/* Related links */}
        <div className="mt-8 border-t border-slate-200 pt-5 dark:border-slate-800">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Related information
          </p>

          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <Link href="/privacy-policy" className={linkClass}>
              Privacy policy
            </Link>
            <Link href="/terms" className={linkClass}>
              Terms of use
            </Link>
            <Link href="/help" className={linkClass}>
              Help and support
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
