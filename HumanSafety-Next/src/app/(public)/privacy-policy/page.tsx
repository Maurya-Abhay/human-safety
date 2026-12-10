
import type { Metadata } from "next";
import Link from "next/link";
import {
  Bullets,
  Callout,
  ContactLines,
  DraftNotice,
  LegalSection,
  Page,
  Section,
  linkClass,
} from "@/components/public/ui";
import { SITE } from "@/components/public/site-info";

export const metadata: Metadata = {
  title: "Privacy Policy | HumanSafety",
  description:
    "Learn what information HumanSafety collects, how it is used, who receives it, how long it is retained and how you control your data.",
};

const collectionItems = [
  "Account information: phone number, name, password (stored as a hash) and optional email.",
  "Trusted contacts: names, phone numbers and email addresses of people you add. They are asked for consent.",
  "Location information: collected when you send an SOS, start location sharing or use nearby search, subject to your permissions.",
  "Device and security information: device identifier, push token, sign-in activity and security events.",
  "Safety activity: SOS events, delivery status, check-ins, family settings, incident reports and support tickets.",
  "Organization information: application details and supporting documents submitted by organizations.",
  "Support communications: information and messages you submit through our contact and support channels.",
  "Safety assistant conversations: messages sent to the assistant, retained for a limited period.",
];

const retentionItems = [
  "Emergency share links remain active for up to 24 hours and stop when the SOS ends.",
  "Closed incident reports, support tickets and organization applications are deleted approximately 90 days after closure, or after 180 days if pending.",
  "Public directory reports are deleted after approximately 90 days.",
  "Safety assistant conversations are deleted after their applicable retention period.",
  "Security and audit records are retained for approximately 2 years.",
  "Account data is retained until you request account deletion, subject to legal and security retention requirements.",
];

function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      {children}
    </div>
  );
}

function LegalCard({
  number,
  title,
  children,
}: {
  number: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={`section-${number}`}
      className="scroll-mt-24 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900/70"
    >
      <div className="flex items-start gap-4">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-sm font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
          {number.padStart(2, "0")}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold text-slate-950 dark:text-white sm:text-lg">
            {title}
          </h2>
          <div className="mt-3 space-y-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function PrivacyPolicyPage() {
  return (
    <Page
      eyebrow="Legal & Privacy"
      title="Your privacy matters."
      description={`Understand how HumanSafety collects, uses, protects and retains your information.${SITE.effectiveDate ? ` Effective ${SITE.effectiveDate}.` : ""}`}
    >
      <LegalLayout>
        <div className="mb-7">
          <DraftNotice />
        </div>

        {/* Introduction */}
        <div className="mb-8 rounded-xl border border-blue-200 bg-blue-50/70 p-5 dark:border-blue-900/60 dark:bg-blue-950/30">
          <p className="text-sm leading-7 text-slate-700 dark:text-slate-300">
            This Privacy Policy explains how HumanSafety handles your
            personal information when you use our website, mobile
            application and related services. We aim to collect only
            information needed to provide and improve our safety services.
          </p>
          <p className="mt-3 text-xs font-medium text-blue-700 dark:text-blue-300">
            Please read this policy carefully before using our services.
          </p>
        </div>

        {/* Quick navigation */}
        <nav
          aria-label="Privacy policy contents"
          className="mb-8 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Policy overview
          </h2>
          <div className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {[
              "Who we are",
              "Information we collect",
              "Why we use information",
              "Who receives information",
              "Data retention",
              "Your rights and choices",
              "Security",
              "Children",
              "Policy changes",
              "Contact and grievances",
            ].map((item, index) => (
              <a
                key={item}
                href={`#section-${index + 1}`}
                className="flex items-center gap-2 py-1 text-sm text-slate-600 transition-colors hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-400"
              >
                <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                  {String(index + 1).padStart(2, "0")}
                </span>
                {item}
              </a>
            ))}
          </div>
        </nav>

        {/* Policy sections */}
        <div className="space-y-4">
          <LegalCard number="1" title="Who we are">
            <p>
              {SITE.legalName || "HumanSafety"} operates the HumanSafety
              website, mobile application and related services
              (&quot;HumanSafety&quot;, &quot;we&quot;, &quot;us&quot; or
              &quot;our&quot;).
            </p>
            <p>
              This policy describes how we collect, use, store and share
              information when you interact with our services.
            </p>
          </LegalCard>

          <LegalCard number="2" title="Information we collect">
            <p>Depending on how you use HumanSafety, we may collect:</p>
            <Bullets items={collectionItems} />
          </LegalCard>

          <LegalCard number="3" title="Why we use your information">
            <p>
              We use information to:
            </p>
            <Bullets
              items={[
                "Create and manage your account.",
                "Deliver SOS alerts and display delivery statuses.",
                "Share location with the people and organizations you choose.",
                "Provide safety check-ins and related features.",
                "Protect accounts and prevent misuse or fraudulent activity.",
                "Provide customer support and process VIP payments.",
                "Meet applicable legal, regulatory and security obligations.",
              ]}
            />
            <p>
              Where required by applicable law, we rely on your consent.
              We may also process information where necessary for legitimate
              purposes or legal compliance.
            </p>
          </LegalCard>

          <LegalCard number="4" title="Who receives your information">
            <p>
              Your information is shared with the trusted contacts and
              organizations you choose, according to your sharing settings.
            </p>
            <p>
              We also work with service providers that support hosting,
              databases, SMS, push notifications, email, payment processing,
              maps (OpenStreetMap), rate limiting, file scanning and the
              safety assistant.
            </p>
            <p>
              These providers process information to deliver their
              respective services. We do not sell your personal information.
              We do not use advertising or analytics trackers on this website.
            </p>
          </LegalCard>

          <LegalCard number="5" title="How long we retain information">
            <p>
              We retain information only for the periods needed for the
              purposes described in this policy, subject to legal and
              security requirements.
            </p>
            <Bullets items={retentionItems} />
            <Callout title="Your data, your control">
              <p>
                You can request account deletion and exercise applicable
                data rights using the options described below.
              </p>
            </Callout>
          </LegalCard>

          <LegalCard number="6" title="Your rights and choices">
            <p>
              Depending on applicable law, you may be able to:
            </p>
            <Bullets
              items={[
                "Access your personal information.",
                "Request correction of inaccurate information.",
                "Export your account data.",
                "Request deletion of your information.",
                "Withdraw consent where processing relies on consent.",
                "Raise privacy concerns or submit a complaint to us or the relevant data protection authority.",
              ]}
            />
            <p>
              You can manage sharing and permissions within the app.
              For deletion instructions, visit{" "}
              <Link href="/delete-account" className={linkClass}>
                Delete your account
              </Link>.
            </p>
          </LegalCard>

          <LegalCard number="7" title="Security of your information">
            <p>
              We use appropriate security measures, including encryption
              in transit, hashed passwords, access controls, rate limits
              and monitoring, to protect information.
            </p>
            <p>
              However, no internet transmission or storage system can be
              guaranteed to be completely secure.
            </p>
            <p>
              Learn more on our{" "}
              <Link href="/security" className={linkClass}>
                Security page
              </Link>.
            </p>
          </LegalCard>

          <LegalCard number="8" title="Children's privacy">
            <p>
              HumanSafety is intended for individuals who are legally
              permitted to use the service in their location.
            </p>
            <p>
              Children should use the service only where permitted by
              applicable law and with appropriate parent or guardian
              involvement.
            </p>
            <p>
              If you believe a child has provided personal information
              without appropriate consent, contact us so we can review
              and take appropriate action.
            </p>
          </LegalCard>

          <LegalCard number="9" title="Changes to this policy">
            <p>
              We may update this Privacy Policy when our services,
              practices or legal requirements change.
            </p>
            <p>
              Updated versions will be published on this page with a
              revised effective date. For significant changes, we may
              also notify you through the app.
            </p>
          </LegalCard>

          <LegalCard number="10" title="Contact and grievances">
            <p>
              For privacy questions, requests, complaints or grievances,
              contact us using the details below.
            </p>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950/60">
              <ContactLines privacy />
            </div>
          </LegalCard>
        </div>

        {/* Footer links */}
        <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-200 pt-6 text-sm dark:border-slate-800">
          <Link href="/terms" className={linkClass}>
            Terms of Service
          </Link>
          <Link href="/refund-policy" className={linkClass}>
            Refund Policy
          </Link>
          <Link href="/security" className={linkClass}>
            Security
          </Link>
          <Link href="/contact" className={linkClass}>
            Contact
          </Link>
        </div>
      </LegalLayout>
    </Page>
  );
}
