
import type { Metadata } from "next";
import {
  Bullets,
  Callout,
  ContactLines,
  Page,
  Section,
} from "@/components/public/ui";

export const metadata: Metadata = {
  title: "Security",
  description:
    "How HumanSafety protects your data and how to report a security problem.",
};

const SECURITY_PRACTICES = [
  "Connections to the website, app and API use HTTPS.",
  "Passwords are stored as hashes, never in plain text.",
  "Access to your data is limited to you and the people you choose. We test that one user cannot read another user's records.",
  "Sensitive actions and sign-ins are rate limited and logged.",
  "Emergency share links are random, expire after 24 hours and stop when the SOS ends.",
  "Uploaded files are scanned before they are accepted.",
  "Staff accounts use extra sign-in protection.",
];

export default function SecurityPage() {
  return (
    <Page
      eyebrow="Security & Trust"
      title="Your safety. Your data. Our responsibility."
      description="Learn how HumanSafety protects your information, handles sensitive access and responds to security concerns."
    >
      {/* Security overview */}
      <Section id="overview" title="Security at a glance" narrow>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[
            {
              value: "HTTPS",
              label: "Encrypted connections",
              icon: "🔒",
            },
            {
              value: "Hashed",
              label: "Password storage",
              icon: "🛡️",
            },
            {
              value: "24 Hours",
              label: "Emergency link expiry",
              icon: "⏱️",
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-blue-100 bg-blue-50/70 p-4 dark:border-blue-900/50 dark:bg-blue-950/20"
            >
              <div className="mb-3 text-xl">{item.icon}</div>
              <p className="text-lg font-bold text-blue-700 dark:text-blue-300">
                {item.value}
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-400">
                {item.label}
              </p>
            </div>
          ))}
        </div>
      </Section>

      {/* Protection practices */}
      <Section
        id="protection"
        title="How we protect your information"
        subtle
        intro="Our security practices are designed to protect accounts, personal information and emergency activity."
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <Bullets items={SECURITY_PRACTICES} />
        </div>
      </Section>

      {/* Security limitation */}
      <Section id="limits" title="Security limitations" narrow>
        <Callout title="No system is perfectly secure">
          <p>
            We continuously work to prevent security problems and address
            them when discovered. However, no website, application or
            technology can guarantee complete protection against every
            possible security risk.
          </p>
        </Callout>
      </Section>

      {/* Report a vulnerability */}
      <Section
        id="report"
        title="Report a security problem"
        subtle
        narrow
        intro="Found a possible vulnerability? Help us make HumanSafety safer by reporting it responsibly."
      >
        <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-5 dark:border-blue-900/50 dark:bg-blue-950/20 sm:p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-xl dark:bg-blue-900/50">
              🛡️
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white">
                Responsible disclosure
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Help us identify and fix security issues.
              </p>
            </div>
          </div>

          <p className="mb-5 text-sm leading-6 text-slate-700 dark:text-slate-300">
            Please report vulnerabilities privately first and give our team
            reasonable time to investigate and fix them. Do not access,
            modify or disclose other people's data.
          </p>

          <div className="rounded-xl border border-blue-200 bg-white p-4 dark:border-blue-900 dark:bg-slate-900">
            <p className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
              Contact our team
            </p>
            <ContactLines />
          </div>
        </div>
      </Section>
    </Page>
  );
}
