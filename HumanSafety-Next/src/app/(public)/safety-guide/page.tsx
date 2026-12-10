
import type { Metadata } from "next";
import Link from "next/link";
import {
  Bullets,
  Callout,
  Cards,
  CtaBand,
  Page,
  Section,
  Steps,
  linkClass,
} from "@/components/public/ui";

export const metadata: Metadata = {
  title: "Safety Guide",
  description:
    "Practical guidance on preparing for emergencies, trusted contacts, responsible location sharing and finding real help.",
};

const preparationSteps = [
  {
    title: "Add trusted contacts",
    text: "Invite people you trust and make sure they accept your invitations.",
  },
  {
    title: "Test your SOS",
    text: "Practise the countdown and cancellation process before an emergency.",
  },
  {
    title: "Prepare your phone",
    text: "Keep your battery charged and mobile data available when travelling.",
  },
  {
    title: "Enable protection",
    text: "On Android, enable protection mode and review battery optimization settings if you need background detection.",
  },
];

export default function SafetyGuidePage() {
  return (
    <Page
      eyebrow="Safety guide"
      title="Be prepared. Stay connected."
      description="Simple, practical guidance to help you prepare, respond and stay connected when it matters."
      notice={false}
      actions={{
        primary: { label: "Download the app", href: "/download" },
        secondary: { label: "How it works", href: "/how-it-works" },
      }}
    >
      {/* Emergency notice */}
      <Section id="emergency" narrow>
        <Callout title="Immediate danger? Call 112 now." tone="emergency">
          <p>
            Always contact emergency services first. HumanSafety helps notify
            your trusted people but does not replace professional emergency
            assistance.
          </p>
          <a
            href="tel:112"
            className="inline-flex min-h-10 items-center justify-center rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Call 112
          </a>
        </Callout>
      </Section>

      {/* Preparation */}
      <Section
        id="prepare"
        title="Prepare before you need help"
        intro="A few simple steps today can make a difficult situation easier to handle."
      >
        <Steps items={preparationSteps} />
        <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900 dark:bg-blue-950/30">
          <p className="text-sm font-semibold text-blue-950 dark:text-blue-200">
            Additional preparation
          </p>
          <p className="mt-1 text-sm leading-6 text-slate-700 dark:text-slate-300">
            Save local emergency numbers and keep important medical information
            somewhere accessible to people who may need it.
          </p>
        </div>
      </Section>

      {/* Emergency response */}
      <Section id="during" title="What to do during an emergency" subtle>
        <div className="grid gap-4 sm:grid-cols-2">
          <article className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              Step 01
            </span>
            <h3 className="mt-2 font-semibold">Contact emergency services</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Call 112 if possible. Move somewhere safer when you can do so
              without increasing danger.
            </p>
          </article>

          <article className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              Step 02
            </span>
            <h3 className="mt-2 font-semibold">Activate SOS</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Use the SOS button. Cancel during the countdown if the activation
              was accidental.
            </p>
          </article>

          <article className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              Step 03
            </span>
            <h3 className="mt-2 font-semibold">Stay informed</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Check your alert status, but never wait for an app notification
              before seeking help.
            </p>
          </article>

          <article className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              Step 04
            </span>
            <h3 className="mt-2 font-semibold">Respond to alerts</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              If someone contacts you through an alert, acknowledge it and
              contact emergency services when necessary.
            </p>
          </article>
        </div>
      </Section>

      {/* Location sharing */}
      <Section
        id="sharing"
        title="Share your location responsibly"
        intro="Location sharing should always be intentional, transparent and under your control."
      >
        <Cards
          cols={2}
          items={[
            {
              title: "Share with a purpose",
              text: "Choose why you are sharing and select the shortest suitable duration. Free supports up to 24 hours and VIP up to 72 hours.",
            },
            {
              title: "Know your audience",
              text: "Review who can access your location before sharing and stop sharing when it is no longer needed.",
            },
            {
              title: "Family requires consent",
              text: "Joining a family does not automatically share your location. Each member makes their own choice.",
            },
            {
              title: "Use safety check-ins",
              text: "Schedule check-ins for commutes and solo journeys, and choose who receives missed-check-in alerts.",
            },
          ]}
        />
      </Section>

      {/* Safety assistant */}
      <Section id="assistant" subtle>
        <div className="grid gap-5 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              Smart assistance
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight">
              Use the safety assistant wisely
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
              Get general safety information, checklists and planning ideas.
              AI-generated information may be inaccurate and cannot assess
              emergencies or replace medical, legal or police professionals.
            </p>
          </div>
          <Link
            href="/features"
            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-blue-300 px-4 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950"
          >
            Explore features
          </Link>
        </div>
      </Section>

      {/* Real assistance */}
      <Section
        id="help"
        title="Where to find real help"
        intro="Technology is useful, but real-world emergency support always comes first."
      >
        <Cards
          cols={3}
          items={[
            {
              title: "Emergency services",
              text: "Call 112 in India for police, ambulance and fire emergencies.",
            },
            {
              title: "Hospitals and clinics",
              text: "Contact the nearest suitable medical facility for professional assistance.",
            },
            {
              title: "Verified directory",
              text: "Explore listed emergency organizations, support services and contact information.",
              href: "/emergency-directory",
            },
          ]}
        />

        <div className="mt-5">
          <Callout title="Important safety reminder">
            <p>
              Directory information may be outdated or incomplete.
              Organization listings are not emergency dispatch services.
              Always contact emergency services directly when needed.
            </p>
          </Callout>
        </div>
      </Section>

      {/* Bottom CTA */}
      <CtaBand
        title="Your safety starts with preparation."
        text="Set up trusted contacts, review your permissions and practise your SOS countdown today."
        primary={{
          label: "Download HumanSafety",
          href: "/download",
        }}
        secondary={{
          label: "Explore how it works",
          href: "/how-it-works",
        }}
      />
    </Page>
  );
}
