import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  FileText,
  ShieldCheck,
} from "lucide-react";
import { PageHero } from "@/components/public/PageHero";

export const metadata: Metadata = {
  title: "Terms of Use",
  description:
    "Review the draft terms governing access to and use of the HumanSafety website and services.",
};

const sections = [
  {
    title: "1. About these terms",
    paragraphs: [
      "These terms describe the proposed conditions for accessing and using the HumanSafety website and related services.",
      "By using the service, users are expected to follow the applicable terms, privacy notice and instructions presented for individual features. The final contracting entity, effective date and applicable jurisdiction must be confirmed before publication.",
    ],
  },
  {
    title: "2. Description of the service",
    paragraphs: [
      "HumanSafety is designed to provide digital safety information and coordination capabilities, including trusted-contact management, family relationships, consent-based information sharing, check-ins, emergency event status and information about support organizations.",
      "The actual functionality available to a user depends on the released version, permissions, configured providers and service availability.",
    ],
  },
  {
    title: "3. Account responsibilities",
    paragraphs: [
      "Users are responsible for providing accurate information where required, maintaining the confidentiality of their credentials and protecting their account from unauthorized access.",
      "Users should not share OTPs, passwords or recovery credentials with another person. Suspected unauthorized account activity should be reported through the designated support process.",
    ],
  },
  {
    title: "4. Family connections and consent",
    paragraphs: [
      "Family membership and trusted-contact relationships must be managed according to the permissions and consent controls provided by the service.",
      "A connection between people does not automatically establish unrestricted access to another person's location, personal information or private records.",
    ],
  },
  {
    title: "5. Emergency features and limitations",
    paragraphs: [
      "HumanSafety is not a police, ambulance, fire or emergency dispatch service. Creating an emergency event does not establish that emergency services or trusted contacts have received a notification or that help has been dispatched.",
      "Users must contact the appropriate local emergency service when immediate assistance is required. HumanSafety must not be treated as a replacement for emergency calling or professional response.",
    ],
  },
  {
    title: "6. Location information",
    paragraphs: [
      "Location-related features are intended to operate according to their specified permission, purpose and access controls.",
      "Users should review recipients and sharing settings carefully. Location information may be delayed, inaccurate or unavailable because of device, connectivity or technical limitations.",
    ],
  },
  {
    title: "7. Organization information",
    paragraphs: [
      "Organizations may submit information for internal review. Submission alone does not guarantee verification, publication, service availability, professional quality or response to a request.",
      "Organization information may change. Users should independently confirm important service details when necessary, especially during urgent situations.",
    ],
  },
  {
    title: "8. AI-assisted information",
    paragraphs: [
      "Where available, AI-assisted features provide informational guidance only. Their responses may be incomplete, inaccurate or unsuitable for a particular situation.",
      "Users should not rely on AI output as a substitute for professional advice, official instructions or emergency services.",
    ],
  },
  {
    title: "9. Acceptable use",
    paragraphs: [
      "Users must not misuse the service to harass, threaten, impersonate, defraud, stalk or unlawfully monitor another person.",
      "Users must not attempt to bypass permissions, gain unauthorized access, interfere with service operations, submit knowingly false reports or misuse organization and emergency workflows.",
    ],
  },
  {
    title: "10. Subscriptions and payments",
    paragraphs: [
      "Where paid features are introduced, the applicable price, billing interval, renewal conditions, taxes, payment methods, cancellation process and refund terms must be presented before purchase.",
      "A subscription should only be activated after the payment provider confirms the relevant transaction through the configured secure verification process.",
      "No proposed VIP price or subscription term should be treated as final unless it is explicitly published in the active checkout flow.",
    ],
  },
  {
    title: "11. Third-party services",
    paragraphs: [
      "The service may depend on external infrastructure and providers for hosting, communication, mapping, payment processing, AI and other integrations.",
      "Third-party services may have their own availability, terms and privacy practices. HumanSafety cannot guarantee that an external provider will operate without interruption.",
    ],
  },
  {
    title: "12. Intellectual property",
    paragraphs: [
      "The HumanSafety name, branding, original website content, software and other materials may be protected by applicable intellectual property laws.",
      "Users may not copy, redistribute, modify or commercially exploit protected materials without the required permission, except where permitted by applicable law.",
    ],
  },
  {
    title: "13. Service availability and changes",
    paragraphs: [
      "Features may be updated, suspended, restricted or discontinued for maintenance, security, operational or legal reasons.",
      "The service may not always be available or error-free. Planned maintenance and material product changes should be communicated through appropriate channels where practical.",
    ],
  },
  {
    title: "14. Suspension and account restrictions",
    paragraphs: [
      "Access may be restricted where necessary to protect users, investigate suspected misuse, address security risks or comply with applicable legal requirements.",
      "The final policy should define the review, notification, appeal and account-termination processes before production publication.",
    ],
  },
  {
    title: "15. Liability and responsibilities",
    paragraphs: [
      "The service is provided subject to the limitations described in the applicable legal terms and law. Digital coordination tools cannot guarantee communication delivery, third-party response, emergency assistance or uninterrupted operation.",
      "Any limitation of liability, exclusion, indemnity or consumer-rights provision must be drafted and reviewed by qualified legal counsel for the applicable jurisdictions.",
    ],
  },
  {
    title: "16. Changes to these terms",
    paragraphs: [
      "These terms may be revised when the product, its services or applicable requirements change.",
      "The final version should specify its effective date and explain how material changes are communicated to users.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PageHero
        eyebrow="Legal Terms"
        title="Terms of use"
        description="Understand the proposed conditions for accessing and using the HumanSafety website and services."
      />

      <section className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200/90 bg-amber-50/80 p-4 dark:border-amber-800/60 dark:bg-amber-950/30 sm:flex-row sm:items-start sm:p-5">
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-amber-100">
              Draft terms — legal review required
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-amber-200/80 sm:text-[13.5px]">
              This draft is not a final legal agreement. The operating entity,
              jurisdiction, effective date, consumer rights, payment conditions
              and other legal provisions must be reviewed and finalized before the
              terms are published.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 sm:py-12 lg:grid-cols-[220px_1fr]">
        <aside className="h-fit rounded-xl border border-slate-200/90 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60 lg:sticky lg:top-20">
          <div className="flex items-center gap-2">
            <FileText
              className="h-4 w-4 text-teal-700 dark:text-teal-400"
              aria-hidden="true"
            />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">
              Terms overview
            </h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Review the service conditions and important limitations.
          </p>
          <Link
            href="/emergency-disclaimer"
            className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 transition hover:text-teal-900 dark:text-teal-400 dark:hover:text-teal-300"
          >
            Emergency disclaimer
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </aside>

        <div className="min-w-0">
          <div className="mb-7 flex items-start gap-3 rounded-xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Responsible use of HumanSafety
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Consent, privacy and clear emergency limitations are important
                conditions of the intended service.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
            {sections.map((section) => (
              <article key={section.title} className="py-5 first:pt-0">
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

          <div className="mt-8 rounded-xl border border-slate-200/90 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900/60">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Questions about these terms?
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-[13.5px]">
              Contact HumanSafety for general questions about the website and
              service.
            </p>
            <Link
              href="/contact"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 transition hover:text-teal-900 dark:text-teal-400 dark:hover:text-teal-300 sm:text-[13px]"
            >
              Contact us
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}