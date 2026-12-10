import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  LockKeyhole,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { PageHero } from "@/components/public/PageHero";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Understand the intended privacy approach for HumanSafety, including personal information, consent-based location sharing, data use and security.",
};

const sections = [
  {
    title: "1. Information covered by this policy",
    paragraphs: [
      "This policy explains how HumanSafety may collect, use, store and share information when people interact with its website and services.",
      "The information involved depends on the features used and may include account details, contact information, family and trusted-contact relationships, safety events, check-in records, location information, organization applications, support messages and technical information.",
    ],
  },
  {
    title: "2. How information may be used",
    paragraphs: [
      "Information may be processed to operate accounts, maintain security, manage consent and permissions, support safety-related workflows, deliver configured notifications, review organization applications and respond to enquiries.",
      "Information may also be used to prevent misuse, investigate security incidents, maintain operational records and meet applicable legal obligations.",
    ],
  },
  {
    title: "3. Location information and consent",
    paragraphs: [
      "Location information is sensitive personal information. The intended HumanSafety design uses purpose-specific permissions rather than automatically providing location access because two people belong to the same family.",
      "Before enabling a location-sharing feature, users should be able to understand its purpose, intended recipients and applicable duration and revocation options. Actual access must be enforced by the service and recorded where appropriate.",
    ],
  },
  {
    title: "4. Family members and trusted contacts",
    paragraphs: [
      "Information about family relationships, invitations and trusted contacts may be processed to support connection and safety workflows.",
      "Being a family member or trusted contact does not, by itself, establish unrestricted permission to view another person's location, account information or private records.",
    ],
  },
  {
    title: "5. Emergency events and check-ins",
    paragraphs: [
      "When safety features are used, related information may include event categories, timestamps, status changes, selected recipients, delivery information and check-in records.",
      "Access to these records should be limited according to the applicable permissions, operational requirements and retention rules. A notification status must not be treated as proof that a person has read or acted on a message.",
    ],
  },
  {
    title: "6. Organizations and support requests",
    paragraphs: [
      "Organization applications may contain organization details, service information, addresses and authorized contact-person information.",
      "This information may be used for internal review, verification workflows, communication and organization administration. Submission does not automatically establish verification or service availability.",
    ],
  },
  {
    title: "7. Service providers and information sharing",
    paragraphs: [
      "HumanSafety may need service providers to support hosting, database operations, communications, payment processing, security monitoring and other required services.",
      "The actual providers, information shared with them, processing locations and applicable safeguards must be identified before this policy is published. Information may also be disclosed where required by applicable law or valid legal process.",
    ],
  },
  {
    title: "8. Payments and subscriptions",
    paragraphs: [
      "Where paid services are enabled, payment processing may be handled by an external payment provider such as Razorpay.",
      "The final policy must accurately explain which payment and transaction information HumanSafety receives, which information remains with the payment provider and how subscription records are retained.",
    ],
  },
  {
    title: "9. AI-assisted features",
    paragraphs: [
      "Where AI-assisted features are enabled, information submitted to those features may be processed by the configured AI service provider.",
      "The final privacy notice must identify the actual provider, the categories of information sent, applicable retention practices and available user controls. Sensitive information should not be sent unnecessarily.",
    ],
  },
  {
    title: "10. Data retention and deletion",
    paragraphs: [
      "Location points are retained for 30 days; expired location shares for 90 days after expiry; and location-access logs, device events, in-app notifications, notification outbox records and delivery records for up to 90 days. AI conversations are retained for 30 days or until deleted.",
      "Incident report details and attachments are removed 90 days after resolution or dismissal. Organization application contact details, review details and documents are removed 90 days after a final decision, or after 180 days without activity if the application remains undecided. Closed support ticket details and messages are removed 90 days after closure, and public contact submissions after 90 days.",
      "Audit logs are retained for two years. Consent records are retained until account deletion, when they are anonymized. Export files are generated for download and are not stored. Payment-record retention, backup handling and legal exceptions require confirmation before production launch; deletion requests may be subject to applicable legal requirements.",
    ],
  },
  {
    title: "11. Security",
    paragraphs: [
      "HumanSafety is intended to use safeguards such as authentication, access controls, permission checks, secure communications, monitoring and audit records to protect information.",
      "No online service can guarantee absolute security. Users should protect their credentials and report suspected unauthorized access through the designated support channel.",
    ],
  },
  {
    title: "12. User choices and privacy requests",
    paragraphs: [
      "The final service should provide appropriate ways to review available personal information, manage permissions, revoke applicable sharing and submit privacy-related requests.",
      "The identity of the privacy contact, available request channels, response process and any applicable limitations must be confirmed before this policy is published.",
    ],
  },
  {
    title: "13. Children and family accounts",
    paragraphs: [
      "Where the service may be used by children or family members, age eligibility, guardian permissions, account ownership and access rights must be clearly defined.",
      "The applicable rules and safeguards must be finalized according to the service's operating jurisdictions before accounts for children are enabled.",
    ],
  },
  {
    title: "14. Policy changes",
    paragraphs: [
      "This policy may be updated when the service, its processing activities or applicable requirements change.",
      "The published notice should identify its effective date and explain how material changes are communicated to affected users.",
    ],
  },
];

const quickLinks = [
  { href: "#location", label: "Location and consent" },
  { href: "#sharing", label: "Information sharing" },
  { href: "#retention", label: "Data retention" },
  { href: "#security", label: "Security" },
];

export default function PrivacyPolicyPage() {
  return (
    <div className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PageHero
        eyebrow="Privacy Notice"
        title="Privacy policy"
        description="Learn about the intended approach to personal information, consent, location sharing and responsible data handling within HumanSafety."
      />

      <section className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200/90 bg-amber-50/80 p-4 dark:border-amber-800/60 dark:bg-amber-950/30 sm:flex-row sm:items-start sm:p-5">
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-amber-100">
              Draft policy — legal and operational review required
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-amber-200/80 sm:text-[13.5px]">
              This is a draft based on the intended HumanSafety product design.
              It must be checked against the actual implementation, service
              providers, data retention configuration and applicable legal
              requirements before publication.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 sm:py-12 lg:grid-cols-[220px_1fr]">
        <aside className="h-fit rounded-xl border border-slate-200/90 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60 lg:sticky lg:top-20">
          <div className="flex items-center gap-2">
            <ShieldCheck
              className="h-4 w-4 text-teal-700 dark:text-teal-400"
              aria-hidden="true"
            />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">
              Policy overview
            </h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Review each section to understand the intended data practices.
          </p>
          <nav aria-label="Privacy policy sections" className="mt-3.5 space-y-1.5">
            {quickLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="block rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-white hover:text-teal-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-teal-300"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </aside>

        <div className="min-w-0">
          <div className="mb-7 flex items-start gap-3 rounded-xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300">
              <LockKeyhole className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Privacy and personal control
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Consent, transparency and restricted access are central to the
                intended product design.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
            {sections.map((section, index) => (
              <article
                key={section.title}
                id={
                  index === 2
                    ? "location"
                    : index === 6
                      ? "sharing"
                      : index === 9
                        ? "retention"
                        : index === 10
                          ? "security"
                          : undefined
                }
                className="scroll-mt-20 py-5 first:pt-0"
              >
                <h2 className="text-sm font-bold text-slate-950 dark:text-white sm:text-[15px]">
                  {section.title}
                </h2>
                <div className="mt-2 space-y-2.5">
                  {section.paragraphs.map((paragraph) => (
                    <p
                      key={paragraph}
                      className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-[13.5px]"
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>
              </article>
            ))}
          </div>

          <div className="mt-8 flex items-start gap-3 rounded-xl border border-slate-200/90 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-teal-700 dark:bg-slate-900 dark:text-teal-400">
              <MapPin className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Questions about privacy?
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-[13.5px]">
                Use the contact page for general privacy enquiries. The final
                publication must identify the designated privacy contact and
                request process.
              </p>
              <Link
                href="/contact"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 transition hover:text-teal-900 dark:text-teal-400 dark:hover:text-teal-300 sm:text-[13px]"
              >
                Contact HumanSafety
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}