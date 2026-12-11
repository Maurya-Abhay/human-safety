"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  ShieldAlert,
  ArrowRight,
  ArrowDown,
  CheckCircle2,
  LockKeyhole,
  Users,
  MapPin,
  Heart,
  Hospital,
  Ambulance,
  Siren,
  Activity,
  X,
  UserRound,
  HeartHandshake,
} from "lucide-react";

import {
  Bullets,
  Callout,
  Cards,
  CtaBand,
  Faq,
  Section,
  Steps,
  linkClass,
} from "@/components/public/ui";

import { ESSENTIALS_FREE } from "@/components/public/site-info";

const transferStages = [
  {
    step: "01",
    title: "SOS Triggered",
    detail: "Countdown starts with option to cancel accidental press",
    target: "Device & Outbox Queue",
    icon: ShieldAlert,
    badgeClass: "bg-red-500/10 text-red-700 dark:text-red-300",
    iconClass: "bg-red-500/10 text-red-600 dark:text-red-400",
  },
  {
    step: "02",
    title: "Location Packet Ready",
    detail: "Time-limited location & status prepared per consent settings",
    target: "Consent & Location Layer",
    icon: MapPin,
    badgeClass: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
    iconClass: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  },
  {
    step: "03",
    title: "Transferred to Your Circle",
    detail: "Alert & live view link sent to selected contacts & family",
    target: "Trusted Contacts · Family · Nearby",
    icon: Users,
    badgeClass: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
    iconClass: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
  },
  {
    step: "04",
    title: "Directory Access Available",
    detail: "Quick access to nearby hospitals, ambulance & police info",
    target: "Hospital · Ambulance · Police",
    icon: Hospital,
    badgeClass: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    iconClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  },
];

function HeroSection() {
  const [active, setActive] = useState(false);
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    if (!active || countdown <= 0) return;

    const timer = window.setTimeout(() => {
      setCountdown((value) => value - 1);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [active, countdown]);

  const startDemo = () => {
    setCountdown(5);
    setActive(true);
  };

  const stopDemo = () => {
    setActive(false);
    setCountdown(5);
  };

  // Map 5s countdown down to 0s into active flow stage 0..3
  const activeStageIndex = !active
    ? -1
    : countdown >= 4
      ? 0
      : countdown === 3
        ? 1
        : countdown >= 1
          ? 2
          : 3;

  return (
    <section className="relative border-b border-slate-200 bg-slate-50 text-slate-950 dark:border-slate-800 dark:bg-slate-950 dark:text-white">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1fr_1.05fr] lg:py-20">
        {/* LEFT: INTRO & PRIMARY ACTIONS */}
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-3 py-1.5 text-[10px] font-bold tracking-[0.14em] text-blue-800 dark:border-blue-900 dark:bg-slate-900 dark:text-blue-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            PERSONAL SAFETY · YOUR CONTROL
          </div>

          <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.5rem]">
            Your safety.
            <span className="block text-blue-700 dark:text-blue-400">
              Your people.
            </span>
            Always connected.
          </h1>

          <p className="mt-5 max-w-lg text-sm leading-7 text-slate-600 dark:text-slate-300 sm:text-base">
            Stay connected with people you trust. Send SOS alerts, arrange safety
            check-ins and share your location with consent when you need
            support.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/download"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white transition hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Get HumanSafety
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href="/how-it-works"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 transition hover:border-blue-400 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              How it works
            </Link>
            <Link
              href="/my-safety"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-5 text-sm font-semibold text-blue-800 transition hover:border-blue-400 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200"
            >
              My Safety
            </Link>
          </div>

          <div className="mt-7 flex flex-wrap gap-x-5 gap-y-3 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-blue-600" />
              Essential safety is free
            </span>
            <span className="flex items-center gap-1.5">
              <LockKeyhole className="h-4 w-4 text-blue-600" />
              Consent-based sharing
            </span>
          </div>
        </div>

        {/* RIGHT: CLEAN TRANSFER FLOW (NO CARD WRAPPER) */}
        <div className="w-full">
          {/* Top Flow Header & Demo Trigger */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                Alert & Location Transfer Flow
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {active
                  ? countdown > 0
                    ? `Demo running (${countdown}s) — showing step-by-step transfer`
                    : "Demo flow complete — no real alert was sent"
                  : "How an alert & live location move from you to your circle"}
              </p>
            </div>

            <button
              type="button"
              onClick={active ? stopDemo : startDemo}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition ${
                active
                  ? "border border-red-300 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
                  : "bg-blue-700 text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              }`}
            >
              {active ? (
                <>
                  <X className="h-3.5 w-3.5" />
                  Reset Demo ({countdown}s)
                </>
              ) : (
                <>
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Run SOS Flow Demo
                </>
              )}
            </button>
          </div>

          {/* Vertical Structured Flow */}
          <div className="mt-5">
            {transferStages.map((stage, index) => {
              const Icon = stage.icon;
              const isCurrent = activeStageIndex === index;
              const isPassed = active && activeStageIndex > index;
              const isHighlighted = isCurrent || isPassed;

              return (
                <React.Fragment key={stage.step}>
                  <div
                    className={`flex items-start gap-4 py-3 transition-colors ${
                      isCurrent
                        ? "border-l-2 border-blue-600 pl-3.5 dark:border-blue-400"
                        : isPassed
                          ? "border-l-2 border-emerald-500 pl-3.5"
                          : "border-l-2 border-slate-200 pl-3.5 dark:border-slate-800"
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        isCurrent
                          ? "bg-blue-700 text-white dark:bg-blue-600"
                          : isPassed
                            ? "bg-emerald-600 text-white"
                            : stage.iconClass
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500">
                            {stage.step}
                          </span>
                          <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                            {stage.title}
                          </h2>
                        </div>

                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                            isCurrent
                              ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                              : isPassed
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                : "bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {isCurrent
                            ? "Transferring now"
                            : isPassed
                              ? "Reached"
                              : stage.target}
                        </span>
                      </div>

                      <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-400">
                        {stage.detail}
                      </p>
                    </div>
                  </div>

                  {index < transferStages.length - 1 && (
                    <div className="flex items-center gap-2 py-0.5 pl-6 text-[10px] font-medium text-slate-400 dark:text-slate-500">
                      <ArrowDown
                        className={`h-3.5 w-3.5 ${
                          isHighlighted ? "text-blue-600 dark:text-blue-400" : ""
                        }`}
                      />
                      <span>
                        {index === 0
                          ? "Then prepares consented location"
                          : index === 1
                            ? "Then transfers alert & link"
                            : "Directory remains available for lookup"}
                      </span>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Compact Recipient Strip Below Flow */}
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-200 pt-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
              <Heart className="h-3.5 w-3.5 text-pink-600" />
              Family circle
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
              <UserRound className="h-3.5 w-3.5 text-violet-600" />
              Nearby (if supported)
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
              <Ambulance className="h-3.5 w-3.5 text-amber-600" />
              Ambulance
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
              <Siren className="h-3.5 w-3.5 text-cyan-600" />
              Police directory
            </span>
          </div>

          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <LockKeyhole className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
            <span>
              Visual flow preview only. Location & alerts follow your permissions;
              emergency services are not auto-dispatched.
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* HERO SECTION */}
      <HeroSection />

      {/* SOS PROCESS */}
      <Section
        id="sos"
        title="Help starts with a simple action"
        intro="A clear SOS process helps you act quickly while keeping control of accidental triggers."
      >
        <Steps
          items={[
            {
              title: "Hold to start",
              text: "Hold the SOS button to begin a countdown. The default is 15 seconds, adjustable from 3 to 30 seconds.",
            },
            {
              title: "Cancel or send",
              text: "Cancel an accidental trigger or choose Send now. If offline, the alert waits for a connection and is sent once.",
            },
            {
              title: "Your contacts respond",
              text: "Your selected contacts receive the alert and can view your shared live location while SOS is active.",
            },
          ]}
        />
      </Section>

      {/* FEATURES */}
      <Section
        id="features"
        title="Everything you need to stay connected"
        intro="Practical safety tools designed to support everyday situations, without compromising your privacy."
        subtle
      >
        <Cards
          items={[
            {
              title: "SOS alerts",
              text: "Send alerts with a countdown, cancellation option and offline delivery support.",
              href: "/features",
            },
            {
              title: "Live location sharing",
              text: "Share your latest location with trusted contacts through a private, time-limited link.",
              href: "/features",
            },
            {
              title: "Crash and fall checks",
              text: "Motion sensors can detect possible incidents and ask if you are OK. Detection is best effort.",
              href: "/features",
            },
            {
              title: "Consent-based sharing",
              text: "Choose why, when and for how long your location is shared. Stop sharing whenever you want.",
              href: "/features",
            },
            {
              title: "Family circles",
              text: "Create family connections with invitations and permissions that respect individual privacy.",
              href: "/features",
            },
            {
              title: "Safety check-ins",
              text: "Schedule check-ins for commutes and journeys, with your chosen response if one is missed.",
              href: "/features",
            },
          ]}
        />
      </Section>

      {/* PRIVACY */}
      <Section
        id="control"
        title="Your safety. Your choices."
        intro="Being connected should never mean giving up control of your personal information."
      >
        <div className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-900/60 sm:p-8">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400">
              <LockKeyhole className="h-6 w-6" />
            </div>

            <h3 className="mt-5 text-xl font-bold tracking-tight text-slate-950 dark:text-white">
              Privacy is a choice, not a compromise.
            </h3>

            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-400">
              HumanSafety is designed around consent. Your family connections,
              emergency alerts and location permissions remain separate. You
              decide what to share and with whom.
            </p>

            <Link
              href="/privacy-policy"
              className={`mt-5 inline-flex items-center gap-2 text-sm font-semibold ${linkClass}`}
            >
              Explore our privacy policy
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="space-y-5">
            {[
              {
                icon: MapPin,
                title: "Location on your terms",
                text: "Every location share has a purpose and time limit. You can stop it at any time.",
              },
              {
                icon: Users,
                title: "Permission-based access",
                text: "Family membership does not automatically grant anyone access to your location.",
              },
              {
                icon: Activity,
                title: "Motion-based detection",
                text: "Crash and fall checks use motion sensors, not your microphone.",
              },
              {
                icon: ShieldCheck,
                title: "Your trusted network",
                text: "You choose the contacts and organizations connected to your safety circle.",
              },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-blue-700 dark:border-slate-800 dark:bg-slate-900 dark:text-blue-400">
                  <Icon className="h-5 w-5" />
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                    {title}
                  </h3>
                  <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">
                    {text}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* COMMUNITY */}
      <Section
        id="community"
        title="A connected safety community"
        intro="Discover listed organizations and services, or apply to become part of the HumanSafety community."
        subtle
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-7">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-400">
              <HeartHandshake className="h-5 w-5" />
            </div>

            <h3 className="mt-5 text-lg font-bold text-slate-950 dark:text-white">
              Find listed organizations
            </h3>

            <p className="mt-2 text-sm leading-7 text-slate-600 dark:text-slate-400">
              Explore hospitals, clinics, ambulance services and other
              participating organizations in the emergency directory.
            </p>

            <Link
              href="/emergency-directory"
              className={`mt-5 inline-flex items-center gap-2 text-sm font-semibold ${linkClass}`}
            >
              Browse directory
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-7">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-400">
              <ShieldCheck className="h-5 w-5" />
            </div>

            <h3 className="mt-5 text-lg font-bold text-slate-950 dark:text-white">
              Join as an organization
            </h3>

            <p className="mt-2 text-sm leading-7 text-slate-600 dark:text-slate-400">
              Hospitals, clinics, ambulance services and help desks can apply.
              Each application is reviewed before verification.
            </p>

            <Link
              href="/organizations"
              className={`mt-5 inline-flex items-center gap-2 text-sm font-semibold ${linkClass}`}
            >
              Explore organization access
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </Section>

      {/* FREE PLAN */}
      <Section
        id="free"
        title="Essential safety should be accessible"
        intro="Start with the essential safety tools at no cost. VIP adds capacity and convenience, not access to basic safety."
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                HumanSafety Free
              </p>

              <h3 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                Safety essentials, included.
              </h3>

              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                No subscription required for essential safety features.
              </p>
            </div>

            <Link
              href="/pricing"
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 text-sm font-semibold text-slate-800 transition-colors hover:border-blue-300 hover:bg-blue-50 dark:border-slate-700 dark:text-white dark:hover:border-blue-800 dark:hover:bg-slate-800"
            >
              Compare plans
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="my-6 border-t border-slate-100 dark:border-slate-800" />

          <Bullets items={ESSENTIALS_FREE} />
        </div>
      </Section>

      {/* EMERGENCY DISCLAIMER */}
      <Section id="limits" narrow>
        <Callout title="Important: Know what HumanSafety can and cannot do">
          <p>
            HumanSafety is not an emergency service. It does not call or
            dispatch police, ambulance or fire services. Organizations may
            accept, decline or never see a request.
          </p>

          <p>
            Alerts may be delayed by your device, network or service provider.
            Crash and fall detection can miss incidents or trigger incorrectly.
            In an emergency, contact your local emergency services directly.
          </p>

          <p>
            <strong>In India, call 112 for emergency assistance.</strong>
          </p>

          <p>
            <Link href="/emergency-disclaimer" className={linkClass}>
              Read the full emergency disclaimer
            </Link>
          </p>
        </Callout>
      </Section>

      {/* FAQ */}
      <Section
        id="faq"
        title="Frequently asked questions"
        intro="Clear answers about SOS, privacy and the essential safety features."
        narrow
      >
        <Faq
          items={[
            {
              q: "Does HumanSafety call the police or ambulance?",
              a: "No. HumanSafety sends alerts to the contacts and organizations you choose. It does not dispatch emergency services.",
            },
            {
              q: "What happens if I press SOS accidentally?",
              a: "A countdown starts before the alert is sent. You can cancel during this period.",
            },
            {
              q: "Can I use SOS without an internet connection?",
              a: "If you are offline, the alert can wait in the phone's outbox and send when connectivity returns. Delivery is not guaranteed. Contact emergency services directly if you need urgent help.",
            },
            {
              q: "Can my family see my live location automatically?",
              a: "No. Family membership does not automatically provide location access. Location sharing requires your permission.",
            },
            {
              q: "Is HumanSafety SOS free?",
              a: "Yes. SOS and the essential safety tools are available on the Free plan.",
            },
            {
              q: "Does crash detection use my microphone?",
              a: "No. Crash and fall checks use motion sensors. Detection is best effort and may not identify every incident.",
            },
          ]}
        />

        <p className="mt-6 text-sm">
          Still have questions?{" "}
          <Link href="/faq" className={linkClass}>
            Visit the help centre
          </Link>
          .
        </p>
      </Section>

      {/* FINAL CTA */}
      <CtaBand
        title="Build your safety circle today."
        text="Download HumanSafety, add your trusted contacts and understand how the SOS countdown works before you need it."
        primary={{
          label: "Download HumanSafety",
          href: "/download",
        }}
        secondary={{
          label: "Read the safety guide",
          href: "/safety-guide",
        }}
      />
    </div>
  );
}