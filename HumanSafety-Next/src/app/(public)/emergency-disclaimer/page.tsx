
import type { Metadata } from "next";
import Link from "next/link";
import {
  Bullets,
  Callout,
  Page,
  Section,
  linkClass,
} from "@/components/public/ui";

export const metadata: Metadata = {
  title: "Emergency Disclaimer",
  description:
    "What HumanSafety can and cannot do in an emergency: delivery, location, organizations, detection and the safety assistant.",
};

const LIMITATIONS = [
  "HumanSafety does not dispatch police, ambulance or fire.",
  "Alerts can be delayed, fail or not arrive because of the phone, network, battery, settings or a service provider. The app shows the real status.",
  "Location can be missing or inaccurate.",
  "Organizations may accept, decline or never see a request. A listing is not a promise of service.",
  "Crash and fall detection is best effort. It can miss real events and can trigger by mistake.",
  "The safety assistant gives general information only. It is not medical, legal or police advice.",
  "Features can differ by phone. On iPhone some features are limited.",
  "Keep your local emergency numbers available and tell your contacts how to reach you.",
];

const LIMIT_CARDS = [
  {
    number: "01",
    title: "No emergency dispatch",
    text: "HumanSafety alerts your chosen contacts. It does not send emergency services.",
  },
  {
    number: "02",
    title: "Delivery is not guaranteed",
    text: "Network, battery, phone settings and service providers can affect alert delivery.",
  },
  {
    number: "03",
    title: "Location may vary",
    text: "GPS and network conditions can affect location accuracy or availability.",
  },
  {
    number: "04",
    title: "Organizations may not respond",
    text: "A verified listing does not guarantee acceptance, availability or assistance.",
  },
  {
    number: "05",
    title: "Detection has limitations",
    text: "Crash and fall detection can miss incidents or trigger incorrectly.",
  },
  {
    number: "06",
    title: "Assistant is informational",
    text: "Safety assistant responses are general information, not professional advice.",
  },
];

export default function EmergencyDisclaimerPage() {
  return (
    <Page
      eyebrow="Important Safety Information"
      title="Know the limits. Stay prepared."
      description="Understand what HumanSafety can do, what it cannot guarantee and what to do when you need immediate assistance."
      notice={false}
    >
      {/* Emergency action */}
      <Section id="emergency" narrow>
        <div className="overflow-hidden rounded-2xl border border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/20">
          <div className="flex items-center gap-3 border-b border-red-200 px-5 py-4 dark:border-red-900/60">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-xl dark:bg-red-900/50">
              🚨
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-red-700 dark:text-red-300">
                Emergency notice
              </p>
              <h2 className="font-semibold text-slate-950 dark:text-white">
                Need immediate help?
              </h2>
            </div>
          </div>

          <div className="p-5">
            <p className="text-sm leading-6 text-slate-700 dark:text-slate-300">
              HumanSafety is not a substitute for emergency services.
              In danger, call 112 in India or your local emergency
              number first.
            </p>

            <a
              href="tel:112"
              className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-red-700"
            >
              <span aria-hidden="true">☎</span>
              Call 112
            </a>
          </div>
        </div>
      </Section>

      {/* At a glance */}
      <Section
        id="overview"
        title="Understand the limitations"
        subtle
        intro="Important things to know before relying on the platform."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {LIMIT_CARDS.map((item) => (
            <article
              key={item.number}
              className="rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-blue-200 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-900"
            >
              <span className="text-xs font-bold tracking-widest text-blue-600 dark:text-blue-400">
                {item.number}
              </span>

              <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                {item.title}
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                {item.text}
              </p>
            </article>
          ))}
        </div>
      </Section>

      {/* Full limitations */}
      <Section
        id="limits"
        title="What to expect"
        intro="Please keep these practical limitations in mind when using HumanSafety."
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <Bullets items={LIMITATIONS} />
        </div>
      </Section>

      {/* Responsibility */}
      <Section id="responsibility" narrow subtle>
        <Callout title="Stay prepared and use your judgement">
          <p>
            Keep your local emergency numbers available and tell your
            trusted contacts how to reach you. Do not wait for a
            HumanSafety notification or organization response when
            immediate help is needed.
          </p>
        </Callout>

        <p className="mt-5 text-sm leading-6 text-slate-600 dark:text-slate-400">
          You use HumanSafety at your own responsibility. For the
          full terms governing use of the platform, read our{" "}
          <Link href="/terms" className={linkClass}>
            Terms of use
          </Link>.
        </p>
      </Section>
    </Page>
  );
}
