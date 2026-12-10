
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  HeartHandshake,
  LockKeyhole,
  ShieldCheck,
  Users,
  Eye,
  Compass,
  Sparkles,
} from "lucide-react";
import { AboutVisual } from "@/components/public/AboutVisual";

export const metadata: Metadata = {
  title: "About HumanSafety",
  description:
    "Discover the HumanSafety mission, privacy-first principles and thoughtful approach to personal, family and community safety.",
};

const principles = [
  {
    icon: LockKeyhole,
    number: "01",
    title: "Consent comes first",
    description:
      "Personal information should only be shared with appropriate permission. Family connections do not automatically provide access to private location or personal information.",
  },
  {
    icon: Eye,
    number: "02",
    title: "Transparency matters",
    description:
      "People should understand what information is shared, who can access it and whether an action or notification has actually been delivered.",
  },
  {
    icon: ShieldCheck,
    number: "03",
    title: "Privacy by design",
    description:
      "Access to sensitive information should be limited to the people and purposes that genuinely require it.",
  },
  {
    icon: HeartHandshake,
    number: "04",
    title: "Responsible support",
    description:
      "Safety tools should support informed decisions without making unrealistic promises about emergency response or third-party assistance.",
  },
];

const approach = [
  {
    icon: Users,
    title: "People and relationships",
    description:
      "Trusted contacts and family connections should make communication easier while respecting the independence and privacy of every individual.",
  },
  {
    icon: Compass,
    title: "Purposeful technology",
    description:
      "Every safety capability should have a clear purpose, understandable controls and a predictable way for people to manage their information.",
  },
  {
    icon: ShieldCheck,
    title: "Trust through clarity",
    description:
      "A safety platform should clearly distinguish between an event being created, a notification being delivered and assistance actually being provided.",
  },
];

export default function AboutPage() {
  return (
    <main className="overflow-x-clip bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* HERO */}
      <section className="relative isolate overflow-hidden border-b border-slate-200/80 bg-[#f6faf8] dark:border-slate-800 dark:bg-slate-950">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_45%,rgba(20,184,166,0.13),transparent_48%)] dark:bg-[radial-gradient(ellipse_at_75%_45%,rgba(20,184,166,0.12),transparent_48%)]"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-6 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[0.95fr_1.05fr] lg:gap-8 lg:py-14">
          <div className="relative z-10 max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white/90 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:border-teal-900 dark:bg-slate-900 dark:text-teal-300">
              <Sparkles className="h-3.5 w-3.5" />
              OUR PURPOSE & PRINCIPLES
            </div>

            <h1 className="mt-5 text-4xl font-bold leading-[1.1] tracking-tight text-slate-950 dark:text-white sm:text-5xl lg:text-[3.5rem]">
              Safety should build
              <span className="block text-teal-700 dark:text-teal-400">
                trust, not compromise.
              </span>
            </h1>

            <p className="mt-5 max-w-lg text-sm leading-7 text-slate-600 dark:text-slate-300 sm:text-base">
              HumanSafety is built around a thoughtful approach to
              personal, family and community safety—bringing trusted
              connections and useful safety tools together while keeping
              personal choice and privacy at the centre.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="#our-story"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                Discover our approach
                <ArrowRight className="h-4 w-4" />
              </a>

              <Link
                href="/features"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white/90 px-5 text-sm font-semibold text-slate-700 transition hover:border-teal-500 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-600"
              >
                Explore features
              </Link>
            </div>

            <div className="mt-7 grid max-w-md grid-cols-3 gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
              {[
                { icon: LockKeyhole, label: "Privacy first" },
                { icon: Users, label: "People focused" },
                { icon: ShieldCheck, label: "Responsible tech" },
              ].map(({ icon: Icon, label }) => (
                <div key={label} className="flex flex-col gap-2">
                  <Icon className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                  <span className="text-[11px] font-semibold leading-4 text-slate-600 dark:text-slate-400 sm:text-xs">
                    {label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Animated 3D illustration */}
          <div className="relative z-0 -mx-2 sm:mx-0">
            <AboutVisual />
          </div>
        </div>
      </section>

      {/* OUR STORY */}
      <section
        id="our-story"
        className="mx-auto grid max-w-7xl gap-8 px-5 py-14 sm:px-8 sm:py-16 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16"
      >
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-400">
            Who we are
          </p>
          <h2 className="mt-3 text-2xl font-bold leading-tight tracking-tight text-slate-950 dark:text-white sm:text-3xl">
            A more thoughtful way to approach everyday safety.
          </h2>
        </div>

        <div className="space-y-4 text-sm leading-7 text-slate-600 dark:text-slate-300 sm:text-base">
          <p>
            HumanSafety is designed around a simple idea: people should
            be able to organize important safety information, stay
            connected with trusted contacts and communicate more clearly
            during uncertain situations.
          </p>
          <p>
            The platform brings together personal safety tools, family
            connections, consent-based location sharing, safety check-ins
            and information about support organizations.
          </p>
          <p>
            We believe technology should support real human relationships,
            not replace personal judgement or remove individual control.
            Being connected to someone should never mean giving up
            control over personal information.
          </p>
        </div>
      </section>

      {/* MISSION & VISION */}
      <section className="border-y border-slate-200/80 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
          <div className="mb-8 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-400">
              Why we exist
            </p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              Our mission and vision
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <article className="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:border-teal-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-950">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <p className="mt-5 text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                Our mission
              </p>
              <h3 className="mt-2 text-xl font-bold text-slate-950 dark:text-white">
                Make safety information easier to manage.
              </h3>
              <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-400">
                To make personal and family safety information easier
                to manage through responsible technology, clear
                permissions and meaningful connections with trusted
                people.
              </p>
            </article>

            <article className="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:border-teal-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-950">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                <HeartHandshake className="h-5 w-5" />
              </div>
              <p className="mt-5 text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                Our vision
              </p>
              <h3 className="mt-2 text-xl font-bold text-slate-950 dark:text-white">
                A more connected safety ecosystem.
              </h3>
              <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-400">
                To contribute to a connected environment where people,
                families and responsible support organizations can
                communicate with clarity, trust and respect for privacy.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* OUR APPROACH */}
      <section className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-400">
            How we think
          </p>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
            Technology guided by people, purpose and trust.
          </h2>
          <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-400">
            The best safety tools are understandable, respectful
            and designed around real human needs.
          </p>
        </div>

        <div className="mt-9 grid gap-5 md:grid-cols-3">
          {approach.map(({ icon: Icon, title, description }, index) => (
            <article
              key={title}
              className="rounded-xl border border-slate-200 bg-white p-5 transition duration-200 hover:-translate-y-1 hover:border-teal-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="font-mono text-xs font-semibold text-slate-400">
                  0{index + 1}
                </span>
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-950 dark:text-white">
                {title}
              </h3>
              <p className="mt-2 text-sm leading-7 text-slate-600 dark:text-slate-400">
                {description}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* PRINCIPLES */}
      <section className="border-y border-slate-200/80 bg-[#f6faf8] dark:border-slate-800 dark:bg-slate-900/50">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-400">
              What guides us
            </p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              Four principles behind HumanSafety
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-400">
              These principles shape how information is shared,
              how features are designed and how people interact
              with the platform.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {principles.map(({ icon: Icon, number, title, description }) => (
              <article
                key={number}
                className="rounded-xl border border-slate-200 bg-white p-5 transition hover:-translate-y-1 hover:border-teal-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-950"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-400">
                    {number}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-950 dark:text-white">
                  {title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                  {description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* RESPONSIBILITY */}
      <section className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
        <div className="grid gap-7 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-8 md:grid-cols-[1fr_auto] md:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              <CheckCircle2 className="h-4 w-4" />
              A responsible approach
            </div>
            <h2 className="mt-3 text-xl font-bold leading-snug tracking-tight text-slate-950 dark:text-white sm:text-2xl">
              Technology can support safety. It cannot replace emergency services.
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-400">
              HumanSafety helps people organize safety information
              and communicate with selected contacts. It is not a
              police, ambulance or emergency dispatch service. Creating
              an emergency event does not establish that help has
              been dispatched or received.
            </p>
          </div>

          <Link
            href="/emergency-disclaimer"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-teal-800 dark:bg-teal-700 dark:hover:bg-teal-600"
          >
            Emergency disclaimer
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="border-t border-slate-200 bg-slate-950 dark:border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-12 sm:px-8 sm:py-14 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-wider text-teal-300">
              Connect with HumanSafety
            </p>
            <h2 className="mt-2 text-xl font-bold tracking-tight text-white sm:text-2xl">
              Building a more thoughtful approach to safety starts with people.
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-300">
              Contact our team for general questions, organizational
              partnerships or more information about the platform.
            </p>
          </div>

          <Link
            href="/contact"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-slate-950 transition hover:bg-teal-50"
          >
            Talk to our team
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
