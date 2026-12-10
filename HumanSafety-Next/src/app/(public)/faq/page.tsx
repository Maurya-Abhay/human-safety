
import type { Metadata } from "next";
import Link from "next/link";
import {
  Callout,
  Faq,
  Page,
  Section,
  linkClass,
} from "@/components/public/ui";

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description:
    "Find answers about SOS, privacy, family permissions, organizations, safety assistance and pricing.",
};

const emergencyFaqs = [
  {
    q: "Does HumanSafety call the police or an ambulance?",
    a: "No. HumanSafety alerts your selected trusted contacts and permitted organizations. It does not dispatch emergency services. Call 112 in danger.",
  },
  {
    q: "What if I activate SOS by mistake?",
    a: "Every SOS trigger starts with a countdown. You can cancel the alert before the countdown finishes.",
  },
  {
    q: "What happens without an internet connection?",
    a: "The alert waits in your phone's outbox and is sent once when connectivity returns. Call 112 if possible.",
  },
  {
    q: "Who receives my SOS alert?",
    a: "Only your selected trusted contacts and permitted organizations. Delivery channels include app notifications and push, with SMS or email where configured.",
  },
  {
    q: "Is crash and fall detection always accurate?",
    a: "No. Detection works on a best-effort basis. It can miss events or trigger incorrectly, which is why the app asks whether you are OK first.",
  },
];

const privacyFaqs = [
  {
    q: "Who can see my live location?",
    a: "Only people you authorize, according to your selected sharing permissions and duration. During an SOS, selected contacts can access your live location.",
  },
  {
    q: "Can family members track me automatically?",
    a: "No. Joining a family does not automatically share your location. Each member must separately enable sharing.",
  },
  {
    q: "How can I stop location sharing?",
    a: "You can stop an active share from the app. Your private emergency sharing link also stops when the SOS ends.",
  },
  {
    q: "Can I export or delete my information?",
    a: (
      <>
        Yes. Use the privacy options in the app. Read our{" "}
        <Link href="/delete-account" className={linkClass}>
          account deletion guide
        </Link>
        .
      </>
    ),
  },
];

const platformFaqs = [
  {
    q: "How are organizations verified?",
    a: (
      <>
        Organizations submit their details and verify their contact number.
        Our staff review applications before listing them.{" "}
        <Link href="/organizations" className={linkClass}>
          Learn about the verification process
        </Link>
        .
      </>
    ),
  },
  {
    q: "What does the safety assistant do?",
    a: "It provides general safety information, checklists and planning ideas. It is not medical, legal or police advice.",
  },
  {
    q: "Which languages and devices are supported?",
    a: "HumanSafety supports English, Hindi and Hinglish. Android is the main platform; iPhone support is currently limited.",
  },
];

const pricingFaqs = [
  {
    q: "Is SOS free?",
    a: "Yes. Essential safety features, including SOS, alerts, detection and check-ins, remain available on the Free plan.",
  },
  {
    q: "What additional benefits does VIP provide?",
    a: (
      <>
        VIP increases usage limits and adds features such as custom SOS
        messages and priority support.{" "}
        <Link href="/pricing" className={linkClass}>
          Compare Free and VIP plans
        </Link>
        .
      </>
    ),
  },
  {
    q: "How can I cancel VIP?",
    a: (
      <>
        Follow the instructions in our{" "}
        <Link href="/refund-policy" className={linkClass}>
          refund and cancellation policy
        </Link>
        .
      </>
    ),
  },
];

export default function FaqPage() {
  return (
    <Page
      eyebrow="Help centre"
      title="Frequently asked questions"
      description="Quick answers about HumanSafety, emergency alerts, privacy and your account."
      actions={{
        primary: { label: "Contact support", href: "/contact" },
        secondary: { label: "Explore features", href: "/features" },
      }}
    >
      {/* Emergency notice */}
      <Section id="emergency-notice" narrow>
        <Callout title="Facing an emergency?" tone="emergency">
          <p>
            Do not wait for an app response. Contact emergency services
            immediately if you or someone else is in danger.
          </p>
          <a
            href="tel:112"
            className="inline-flex min-h-10 items-center justify-center rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Call 112
          </a>
        </Callout>
      </Section>

      {/* SOS questions */}
      <Section
        id="emergency"
        title="Emergency & SOS"
        intro="Understand alerts, countdowns and emergency response."
      >
        <Faq items={emergencyFaqs} />
      </Section>

      {/* Privacy */}
      <Section
        id="privacy"
        title="Privacy & family permissions"
        subtle
        intro="Your location, data and sharing permissions remain under your control."
      >
        <Faq items={privacyFaqs} />
      </Section>

      {/* Platform */}
      <Section
        id="platform"
        title="Organizations & app"
        intro="Learn about verification, supported platforms and the safety assistant."
      >
        <Faq items={platformFaqs} />
      </Section>

      {/* Pricing */}
      <Section
        id="pricing"
        title="Plans & billing"
        subtle
        intro="Understand Free and VIP features and subscription management."
      >
        <Faq items={pricingFaqs} />
      </Section>

      {/* Support CTA */}
      <Section id="support" narrow>
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-6 text-center dark:border-blue-900 dark:bg-blue-950/30 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
            Need more help?
          </p>

          <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Still have questions?
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600 dark:text-slate-300">
            Our support resources can help you find the right information
            and resolve your questions.
          </p>

          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link
              href="/contact"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Contact us
            </Link>

            <Link
              href="/help"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-blue-300 bg-white px-5 py-2.5 text-sm font-semibold text-blue-800 hover:bg-blue-50 dark:border-blue-800 dark:bg-slate-900 dark:text-blue-300"
            >
              Help & support
            </Link>
          </div>
        </div>
      </Section>
    </Page>
  );
}
