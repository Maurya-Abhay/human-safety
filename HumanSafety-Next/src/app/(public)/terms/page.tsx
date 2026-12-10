
import type { Metadata } from "next";
import Link from "next/link";
import {
  Bullets,
  ContactLines,
  DraftNotice,
  Page,
  linkClass,
} from "@/components/public/ui";
import { SITE } from "@/components/public/site-info";

export const metadata: Metadata = {
  title: "Terms of Use | HumanSafety",
  description:
    "Read the terms and conditions governing access to and use of the HumanSafety website, mobile application and services.",
};

function TermsSection({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={`terms-${number}`}
      className="scroll-mt-24 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900/70"
    >
      <div className="flex items-start gap-4">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-sm font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
          {String(number).padStart(2, "0")}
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

const sections = [
  "Acceptance of terms",
  "Eligibility",
  "Your account",
  "Nature of the service",
  "Acceptable use",
  "Your content",
  "VIP and payments",
  "Organizations",
  "Changes and availability",
  "Disclaimers and liability",
  "Ending your use",
  "Governing law",
  "Contact information",
];

export default function TermsPage() {
  return (
    <Page
      eyebrow="Legal & Terms"
      title="Terms of use."
      description={`Understand the rules, responsibilities and conditions that apply when using HumanSafety.${SITE.effectiveDate ? ` Effective ${SITE.effectiveDate}.` : ""}`}
    >
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">

        {/* Draft notice */}
        <div className="mb-7">
          <DraftNotice />
        </div>

        {/* Introduction */}
        <div className="mb-8 rounded-xl border border-blue-200 bg-blue-50/70 p-5 dark:border-blue-900/60 dark:bg-blue-950/30">
          <h2 className="text-sm font-bold text-blue-800 dark:text-blue-300">
            Before using HumanSafety
          </h2>
          <p className="mt-2 text-sm leading-7 text-slate-700 dark:text-slate-300">
            These Terms of Use explain your rights and responsibilities
            when accessing our website, mobile application and related
            services. Please read them carefully before using HumanSafety.
          </p>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            By accessing or using our services, you agree to these terms.
          </p>
        </div>

        {/* Contents */}
        <nav
          aria-label="Terms of use contents"
          className="mb-8 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            On this page
          </h2>

          <div className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {sections.map((item, index) => (
              <a
                key={item}
                href={`#terms-${index + 1}`}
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

        {/* Terms */}
        <div className="space-y-4">

          <TermsSection number={1} title="Acceptance of terms">
            <p>
              By accessing or using the HumanSafety website, application
              or services, you agree to these Terms of Use, our{" "}
              <Link href="/privacy-policy" className={linkClass}>
                Privacy Policy
              </Link>{" "}
              and{" "}
              <Link href="/emergency-disclaimer" className={linkClass}>
                Emergency Disclaimer
              </Link>.
            </p>
            <p>
              If you do not agree with these terms, please do not use
              HumanSafety.
            </p>
          </TermsSection>

          <TermsSection number={2} title="Who can use HumanSafety">
            <p>
              You must be legally capable of entering into a binding
              agreement under the laws applicable to you.
            </p>
            <p>
              Where permitted by applicable law, minors may use the
              service with appropriate parent or guardian consent.
              You agree to provide accurate and up-to-date information.
            </p>
          </TermsSection>

          <TermsSection number={3} title="Your account and security">
            <Bullets
              items={[
                "Keep your password and registered phone number secure.",
                "Do not share your account credentials with unauthorized people.",
                "Provide accurate information during registration.",
                "Notify us if you suspect unauthorized access or account misuse.",
                "You are responsible for activity performed through your account, to the extent permitted by law.",
              ]}
            />
          </TermsSection>

          <TermsSection number={4} title="What HumanSafety does and does not do">
            <p>
              HumanSafety provides tools that help you notify selected
              trusted contacts and organizations, share information
              and manage personal safety activities.
            </p>
            <p>
              HumanSafety is not an emergency response provider and
              does not dispatch police, ambulance or fire services.
            </p>
            <p>
              We cannot guarantee alert delivery, response time,
              location accuracy or uninterrupted service. In an
              emergency, contact the appropriate emergency service
              directly.
            </p>
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
              <p className="font-semibold">
                Emergency number: 112
              </p>
              <p className="mt-1">
                Never rely solely on HumanSafety when immediate
                emergency assistance is required.
              </p>
            </div>
          </TermsSection>

          <TermsSection number={5} title="Acceptable use">
            <p>You agree not to:</p>
            <Bullets
              items={[
                "Send false, misleading or prank emergency alerts.",
                "Harass, stalk, threaten or track another person without their consent.",
                "Access or share another person's location without proper authorization.",
                "Misuse directory listings, organization services or support features.",
                "Attempt unauthorized access to accounts, systems or information.",
                "Break applicable laws or interfere with the operation and security of the service.",
              ]}
            />
            <p>
              We may restrict, suspend or terminate accounts involved
              in prohibited activities, subject to applicable law.
            </p>
          </TermsSection>

          <TermsSection number={6} title="Your content and permissions">
            <p>
              You retain ownership of the information and content you
              submit through HumanSafety.
            </p>
            <p>
              You grant us permission to process, store and transmit
              that information only as necessary to operate, maintain
              and provide the services described in our{" "}
              <Link href="/privacy-policy" className={linkClass}>
                Privacy Policy
              </Link>.
            </p>
            <p>
              You are responsible for ensuring that information you
              submit or share is accurate and that you have the
              necessary permissions.
            </p>
          </TermsSection>

          <TermsSection number={7} title="VIP plans, subscriptions and payments">
            <p>
              HumanSafety provides essential safety features without
              requiring a VIP subscription. VIP is optional and offers
              increased limits and additional convenience.
            </p>
            <Bullets
              items={[
                "Available prices, billing intervals and benefits are displayed before payment.",
                "Payments are processed through our designated payment provider.",
                "Payment provider terms may also apply to your transaction.",
                "Subscription cancellation and refund conditions are explained in our Refund Policy.",
                "When VIP ends, your account may return to Free plan limits.",
              ]}
            />
            <p>
              Read our{" "}
              <Link href="/pricing" className={linkClass}>
                Pricing and plans
              </Link>{" "}
              and{" "}
              <Link href="/refund-policy" className={linkClass}>
                Refund and cancellation policy
              </Link>.
            </p>
          </TermsSection>

          <TermsSection number={8} title="Organization responsibilities">
            <p>
              Organizations using HumanSafety must provide accurate
              registration details, maintain current contact information
              and respond honestly to requests.
            </p>
            <p>
              We may review, approve, reject, suspend or remove
              organization listings at our discretion, subject to
              applicable law.
            </p>
            <p>
              A verified listing does not guarantee availability,
              acceptance of requests or delivery of services.
            </p>
            <Link href="/organizations" className={linkClass}>
              Organization application and review process
            </Link>
          </TermsSection>

          <TermsSection number={9} title="Changes and service availability">
            <p>
              We may update, modify, suspend or discontinue certain
              features to maintain security, improve functionality
              or comply with legal requirements.
            </p>
            <p>
              Where appropriate, important changes will be communicated
              through the application or our website.
            </p>
            <p>
              We do not guarantee that every feature will always be
              available without interruption.
            </p>
          </TermsSection>

          <TermsSection number={10} title="Disclaimers and limits of liability">
            <p>
              To the extent permitted by applicable law, HumanSafety
              services are provided on an &quot;as is&quot; and
              &quot;as available&quot; basis.
            </p>
            <p>
              We do not guarantee that alerts will always reach their
              intended recipients or that third parties will respond.
            </p>
            <p>
              To the extent permitted by law, we are not responsible
              for indirect or consequential losses arising from service
              interruptions, delayed notifications or failed delivery.
            </p>
            <p>
              Nothing in these terms excludes or limits any right,
              remedy or liability that cannot legally be excluded
              or limited under applicable law.
            </p>
            <Link href="/emergency-disclaimer" className={linkClass}>
              Read the complete Emergency Disclaimer
            </Link>
          </TermsSection>

          <TermsSection number={11} title="Ending your use">
            <p>
              You may stop using HumanSafety at any time.
            </p>
            <p>
              You can also request account deletion through the
              available account settings or follow our{" "}
              <Link href="/delete-account" className={linkClass}>
                account deletion instructions
              </Link>.
            </p>
            <p>
              We may suspend or terminate access where required
              for security, misuse prevention or legal compliance.
            </p>
          </TermsSection>

          <TermsSection number={12} title="Governing law and jurisdiction">
            <p>
              These terms are governed by the laws of India,
              subject to applicable mandatory legal protections.
            </p>
            <p>
              {SITE.jurisdiction
                ? `Subject to applicable law, disputes will be subject to the jurisdiction of ${SITE.jurisdiction}.`
                : "Disputes will be handled by the courts having jurisdiction under applicable Indian law."}
            </p>
          </TermsSection>

          <TermsSection number={13} title="Contact and support">
            <p>
              For questions about these terms, account issues or
              service-related concerns, contact our team using
              the details below.
            </p>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950/60">
              <ContactLines />
            </div>
          </TermsSection>
        </div>

        {/* Related legal documents */}
        <div className="mt-8 border-t border-slate-200 pt-6 dark:border-slate-800">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Related legal documents
          </h2>

          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-3 text-sm">
            <Link href="/privacy-policy" className={linkClass}>
              Privacy Policy
            </Link>
            <Link href="/refund-policy" className={linkClass}>
              Refund Policy
            </Link>
            <Link href="/emergency-disclaimer" className={linkClass}>
              Emergency Disclaimer
            </Link>
            <Link href="/contact" className={linkClass}>
              Contact
            </Link>
          </div>
        </div>
      </div>
    </Page>
  );
}
