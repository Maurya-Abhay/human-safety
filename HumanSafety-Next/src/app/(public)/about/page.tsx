
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ShieldCheck,
  Eye,
  LockKeyhole,
  HeartHandshake,
  Users,
  Building2,
  UserRound,
} from "lucide-react";

import {
  Callout,
  Cards,
  CtaBand,
  Page,
  Section,
  linkClass,
} from "@/components/public/ui";

import { SITE } from "@/components/public/site-info";

export const metadata: Metadata = {
  title: "About HumanSafety | Privacy-First Personal Safety",
  description:
    "Discover HumanSafety's mission, privacy-first principles and approach to connecting people, families and trusted support organizations.",
};

const principles = [
  {
    title: "Consent comes first",
    text: "Location sharing and alerts stay under your control. You choose who receives information and when sharing ends.",
  },
  {
    title: "Honest communication",
    text: "Know whether an alert is pending, sent or delivered. HumanSafety never claims emergency help has been dispatched.",
  },
  {
    title: "Privacy by design",
    text: "Safety should not mean constant monitoring. Permissions remain separate, visible and under your control.",
  },
  {
    title: "Essential safety for everyone",
    text: "SOS, trusted contact alerts, safety check-ins and essential safety tools remain available on the free plan.",
  },
];

const platform = [
  {
    title: "Individuals",
    text: "Create a personal safety circle, send SOS alerts and keep trusted contacts informed when it matters.",
    icon: UserRound,
  },
  {
    title: "Families",
    text: "Connect through invitations and individual permissions. Family membership never automatically grants location access.",
    icon: Users,
  },
  {
    title: "Organizations",
    text: "Hospitals, clinics, ambulance services and help desks can apply for review before appearing as verified organizations.",
    icon: Building2,
  },
];

export default function AboutPage() {
  return (
    <Page
      eyebrow="About HumanSafety"
      title="Safety built around people, trust and control."
      description="A personal safety platform designed to help people stay connected with trusted contacts, share information with consent and make informed decisions when it matters."
      actions={{
        primary: {
          label: "Explore features",
          href: "/features",
        },
        secondary: {
          label: "Contact our team",
          href: "/contact",
        },
      }}
    >
      {/* Mission */}
      <Section
        id="mission"
        title="Why HumanSafety exists"
        intro="Personal safety should be accessible without sacrificing privacy."
        narrow
      >
        <div className="space-y-4 text-base leading-8 text-slate-600 dark:text-slate-400">
          <p>
            In an uncertain situation, reaching the right people quickly can
            make a meaningful difference. But staying connected should never
            require giving up control of your personal information.
          </p>

          <p>
            HumanSafety brings SOS alerts, trusted contacts, consent-based
            location sharing, family circles and safety check-ins together in
            one platform.
          </p>

          <p>
            Our approach is straightforward: make safety tools easier to use,
            keep permissions transparent and communicate clearly about what
            the technology can and cannot do.
          </p>
        </div>
      </Section>

      {/* Principles */}
      <Section
        id="principles"
        title="The principles behind our platform"
        intro="Every safety feature should follow the same foundation: trust, transparency and personal control."
        subtle
      >
        <Cards cols={2} items={principles.map((item) => ({
          title: item.title,
          text: item.text,
        }))} />
      </Section>

      {/* Platform */}
      <Section
        id="platform"
        title="One platform. Three connected groups."
        intro="HumanSafety brings people, families and support organizations together through clearly defined permissions."
      >
        <div className="grid gap-4 md:grid-cols-3">
          {platform.map(({ title, text, icon: Icon }) => (
            <article
              key={title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-colors hover:border-blue-200 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-blue-900"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/60 dark:text-blue-300">
                <Icon className="h-5 w-5" />
              </div>

              <h3 className="mt-5 text-lg font-bold text-slate-950 dark:text-white">
                {title}
              </h3>

              <p className="mt-2 text-sm leading-7 text-slate-600 dark:text-slate-400">
                {text}
              </p>
            </article>
          ))}
        </div>
      </Section>

      {/* Privacy */}
      <Section
        id="privacy"
        title="Your safety. Your information. Your choice."
        subtle
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
            <ShieldCheck className="h-6 w-6 shrink-0 text-blue-700 dark:text-blue-400" />
            <div>
              <h3 className="font-semibold">Permission-based access</h3>
              <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">
                Location and safety permissions are separate choices, not
                automatic privileges.
              </p>
            </div>
          </div>

          <div className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
            <Eye className="h-6 w-6 shrink-0 text-blue-700 dark:text-blue-400" />
            <div>
              <h3 className="font-semibold">Transparent sharing</h3>
              <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">
                Understand what you share, who receives it and how long
                access remains available.
              </p>
            </div>
          </div>

          <div className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
            <LockKeyhole className="h-6 w-6 shrink-0 text-blue-700 dark:text-blue-400" />
            <div>
              <h3 className="font-semibold">Personal control</h3>
              <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">
                Manage permissions and stop location sharing when you choose.
              </p>
            </div>
          </div>

          <div className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
            <HeartHandshake className="h-6 w-6 shrink-0 text-blue-700 dark:text-blue-400" />
            <div>
              <h3 className="font-semibold">Accessible essentials</h3>
              <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">
                Core safety features are available without requiring a VIP
                subscription.
              </p>
            </div>
          </div>
        </div>

        <p className="mt-6 text-sm">
          <Link href="/privacy-policy" className={linkClass}>
            Read our Privacy Policy <ArrowRight className="inline h-3.5 w-3.5" />
          </Link>
        </p>
      </Section>

      {/* Limitations */}
      <Section id="limitations" narrow>
        <Callout
          title="An important distinction: HumanSafety is not an emergency service."
          tone="emergency"
        >
          <p>
            HumanSafety does not dispatch police, ambulance or fire services.
            Alerts may be delayed, and organizations may not accept or respond
            to requests.
          </p>

          <p>
            In an emergency, contact the appropriate emergency services
            directly. In India, call 112.
          </p>

          <p>
            <Link href="/emergency-disclaimer" className={linkClass}>
              Read the complete emergency disclaimer
            </Link>
          </p>
        </Callout>
      </Section>

      {/* Company */}
      {(SITE.legalName || SITE.address) && (
        <Section id="company" title="Company information" narrow subtle>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
            {SITE.legalName && (
              <p className="font-semibold text-slate-900 dark:text-white">
                {SITE.legalName}
              </p>
            )}

            {SITE.address && (
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                {SITE.address}
              </p>
            )}
          </div>
        </Section>
      )}

      {/* Final CTA */}
      <CtaBand
        title="Take a closer look at HumanSafety."
        text="Explore the safety tools, understand how they work and build a safety circle with the people you trust."
        primary={{
          label: "Explore features",
          href: "/features",
        }}
        secondary={{
          label: "Get in touch",
          href: "/contact",
        }}
      />
    </Page>
  );
}
