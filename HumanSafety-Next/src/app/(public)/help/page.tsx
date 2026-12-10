
import type { Metadata } from "next";
import Link from "next/link";
import {
  Callout,
  Cards,
  Page,
  Section,
} from "@/components/public/ui";
import { SITE } from "@/components/public/site-info";

export const metadata: Metadata = {
  title: "Help and Support",
  description:
    "Get help with your account, privacy requests, directory corrections, organizations and reporting abuse.",
};

const supportTopics = [
  {
    title: "Account & sign-in",
    text: "Get assistance with phone verification, password resets and device sign-ins.",
    href: "/faq",
    category: "ACCOUNT",
  },
  {
    title: "Privacy & personal data",
    text: "Learn how to export your information, request account deletion or ask privacy questions.",
    href: "/delete-account",
    category: "PRIVACY",
  },
  {
    title: "Directory corrections",
    text: "Report incorrect contact details, outdated listings or inaccurate organization information.",
    href: "/emergency-directory",
    category: "DIRECTORY",
  },
  {
    title: "Organization support",
    text: "Apply to join the network, check an application or update organization details.",
    href: "/organizations",
    category: "ORGANIZATIONS",
  },
  {
    title: "Report abuse or misuse",
    text: "Report false alerts, harassment, inappropriate behaviour or misuse of location sharing.",
    href: "/contact",
    category: "SAFETY",
  },
  {
    title: "General enquiries",
    text: "Have another question? Send our team a message for further assistance.",
    href: "/contact",
    category: "GENERAL",
  },
];

export default function HelpPage() {
  return (
    <Page
      eyebrow="Help & support"
      title="We're here to help."
      description="Find answers, manage your account and connect with the right support resources."
      actions={{
        primary: { label: "Contact support", href: "/contact" },
        secondary: { label: "Browse FAQs", href: "/faq" },
      }}
    >
      {/* Emergency assistance */}
      <Section id="emergency" narrow>
        <Callout title="Need emergency assistance?" tone="emergency">
          <p>
            HumanSafety support cannot dispatch emergency services. If you
            or someone else is in immediate danger, contact emergency
            services directly.
          </p>
          <a
            href="tel:112"
            className="mt-2 inline-flex min-h-10 items-center justify-center rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Call 112
          </a>
        </Callout>
      </Section>

      {/* Support topics */}
      <Section
        id="topics"
        title="What do you need help with?"
        intro="Choose a category below to find the right information and support."
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {supportTopics.map((topic, index) => (
            <article
              key={topic.category}
              className="group flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 transition-all duration-200 hover:-translate-y-1 hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-800"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-[0.12em] text-blue-700 dark:text-blue-400">
                  {topic.category}
                </span>
                <span className="text-xs font-semibold text-slate-400">
                  0{index + 1}
                </span>
              </div>

              <h3 className="mt-5 text-base font-bold text-slate-900 dark:text-white">
                {topic.title}
              </h3>

              <p className="mt-2 flex-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
                {topic.text}
              </p>

              <Link
                href={topic.href}
                className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 transition-colors hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300"
              >
                Get help
                <span
                  aria-hidden="true"
                  className="transition-transform group-hover:translate-x-1"
                >
                  →
                </span>
              </Link>
            </article>
          ))}
        </div>
      </Section>

      {/* Support information */}
      {(SITE.supportHours || SITE.replyTime) && (
        <Section id="hours" subtle>
          <div className="grid gap-5 md:grid-cols-[1fr_1.2fr] md:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                Support information
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight">
                We're ready to listen.
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                Find our available support hours and expected response time.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {SITE.supportHours && (
                <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Support hours
                  </p>
                  <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                    {SITE.supportHours}
                  </p>
                </div>
              )}

              {SITE.replyTime && (
                <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Expected response
                  </p>
                  <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                    {SITE.replyTime}
                  </p>
                </div>
              )}
            </div>
          </div>
        </Section>
      )}

      {/* Final assistance */}
      <Section id="more-help" narrow>
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-6 text-center dark:border-blue-900 dark:bg-blue-950/30 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
            Still need assistance?
          </p>

          <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Can't find what you're looking for?
          </h2>

          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600 dark:text-slate-300">
            Tell us what happened. Our support team can help direct your
            enquiry to the appropriate place.
          </p>

          <Link
            href="/contact"
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Contact our team
          </Link>
        </div>
      </Section>
    </Page>
  );
}
