
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  AlertTriangle,
  BellRing,
  Building2,
  CheckCircle2,
  Clock3,
  Eye,
  KeyRound,
  LockKeyhole,
  MapPin,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  UserRoundCheck,
  Users,
  Workflow,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export const metadata: Metadata = {
  title: "How HumanSafety Works",
  description:
    "Learn how HumanSafety works, from phone verification and trusted contacts to family permissions, consent-based location sharing, SOS events and organization support.",
};

type Step = {
  number: string;
  icon: LucideIcon;
  title: string;
  description: string;
  details: string[];
};

const steps: Step[] = [
  {
    number: "01",
    icon: Smartphone,
    title: "Create your account",
    description:
      "Start by registering with your mobile number. HumanSafety uses phone verification to help establish that you control the number associated with your account.",
    details: [
      "Enter your mobile number.",
      "Receive and verify the OTP.",
      "Complete the required account information.",
      "Create a secure password for subsequent logins.",
    ],
  },
  {
    number: "02",
    icon: Users,
    title: "Build your trusted circle",
    description:
      "Add the people you want to include in your personal safety network. Trusted contacts can receive relevant updates when you choose to involve them.",
    details: [
      "Add or invite trusted contacts.",
      "Manage invitations and their status.",
      "Review who can receive which updates.",
      "Remove a contact when access is no longer appropriate.",
    ],
  },
  {
    number: "03",
    icon: LockKeyhole,
    title: "Configure your privacy",
    description:
      "Review your account, privacy and emergency preferences before using safety features. Being connected to someone does not automatically grant access to your private information.",
    details: [
      "Review your personal and emergency information.",
      "Choose applicable sharing permissions.",
      "Review notification preferences.",
      "Keep your account and recovery information secure.",
    ],
  },
  {
    number: "04",
    icon: MapPin,
    title: "Use location and check-ins",
    description:
      "Use location sharing for a defined purpose and duration. Set check-ins for activities such as a commute or journey and decide which trusted contacts may receive relevant updates.",
    details: [
      "Choose the intended location recipients.",
      "Review the purpose and duration of sharing.",
      "Create a check-in with an expected completion time.",
      "Stop sharing or update your check-in when plans change.",
    ],
  },
  {
    number: "05",
    icon: BellRing,
    title: "Create and review safety events",
    description:
      "When you need to notify your trusted circle, create an emergency event, select the relevant category and review its actual notification status.",
    details: [
      "Select the emergency event category.",
      "Confirm the event information.",
      "Notify the selected recipients through configured channels.",
      "Review status updates and recipient acknowledgments.",
    ],
  },
];

const dailyTools = [
  {
    icon: Users,
    title: "Family connections",
    description:
      "Create or join a family group, manage invitations and understand the permissions associated with each membership.",
    note: "Family membership does not automatically grant location access.",
    href: "/features",
    link: "Explore family features",
  },
  {
    icon: MapPin,
    title: "Location sharing",
    description:
      "Select the recipients, purpose and duration of a location-sharing session. Stop sharing when the purpose has ended.",
    note: "Location accuracy and availability depend on device permissions and connectivity.",
    href: "/safety-guide",
    link: "Read the safety guide",
  },
  {
    icon: Clock3,
    title: "Safety check-ins",
    description:
      "Set an expected check-in time, complete it when appropriate and configure a follow-up process for an overdue check-in.",
    note: "A missed check-in alone does not prove that an emergency has occurred.",
    href: "/features",
    link: "Explore check-ins",
  },
  {
    icon: Building2,
    title: "Support organizations",
    description:
      "Explore reviewed organization profiles, examine their listed services and submit a request where the organization supports it.",
    note: "An organization listing does not guarantee availability or emergency response.",
    href: "/organizations",
    link: "Explore organizations",
  },
];

const deliveryStages = [
  {
    label: "Queued",
    description:
      "The request has been recorded and is waiting for processing or delivery.",
    color: "bg-amber-500",
  },
  {
    label: "Sent",
    description:
      "The communication provider has accepted the request for sending.",
    color: "bg-blue-500",
  },
  {
    label: "Delivered",
    description:
      "The delivery provider has reported successful delivery, where supported.",
    color: "bg-teal-600",
  },
  {
    label: "Acknowledged",
    description:
      "The recipient has explicitly confirmed the notification through a supported action.",
    color: "bg-emerald-600",
  },
];

export default function HowItWorksPage() {
  return (
    <main className="overflow-x-clip bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">

      {/* HERO */}
      <section className="relative isolate overflow-hidden border-b border-slate-200/80 bg-[#f6faf8] dark:border-slate-800 dark:bg-slate-950">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_45%,rgba(20,184,166,0.13),transparent_48%)] dark:bg-[radial-gradient(ellipse_at_75%_45%,rgba(20,184,166,0.12),transparent_48%)]"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:py-10">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white/90 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:border-teal-900 dark:bg-slate-900 dark:text-teal-300">
              <Workflow className="h-3.5 w-3.5" />
              A SIMPLE, CLEAR PROCESS
            </div>

            <h1 className="mt-5 text-4xl font-bold leading-[1.1] tracking-tight text-slate-950 dark:text-white sm:text-5xl lg:text-[3.5rem]">
              Understand your safety network.
              <span className="block text-teal-700 dark:text-teal-400">
                Stay in control.
              </span>
            </h1>

            <p className="mt-5 max-w-lg text-sm leading-7 text-slate-600 dark:text-slate-300 sm:text-base">
              From verifying your phone number to managing trusted contacts,
              sharing your location with consent and reviewing emergency
              updates, HumanSafety keeps the important steps understandable.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="#getting-started"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                Explore the process
                <ArrowDown className="h-4 w-4" />
              </a>

              <Link
                href="/features"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white/90 px-5 text-sm font-semibold text-slate-700 transition hover:border-teal-500 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-600"
              >
                View features
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-200 pt-5 text-xs font-medium text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                Explicit consent
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                Clear permissions
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                Transparent status
              </span>
            </div>
          </div>

          {/* Workflow visual */}
          <div className="relative mx-auto w-full max-w-lg">
            <div className="absolute inset-10 rounded-full bg-teal-300/20 blur-3xl dark:bg-teal-500/10" />

            <div className="relative rounded-3xl border border-slate-200 bg-white/90 p-5 shadow-xl shadow-slate-900/5 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 sm:p-7">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                    HumanSafety workflow
                  </p>
                  <h2 className="mt-1 text-base font-bold text-slate-950 dark:text-white">
                    From setup to safety updates
                  </h2>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                  <ShieldCheck className="h-5 w-5" />
                </div>
              </div>

              <div className="relative mt-6 space-y-4">
                <div className="absolute bottom-7 left-[19px] top-7 w-px bg-gradient-to-b from-teal-300 via-teal-500 to-emerald-300 dark:from-teal-800 dark:via-teal-600 dark:to-emerald-800" />

                {[
                  {
                    icon: Smartphone,
                    title: "Account verification",
                    sub: "Phone number and secure access",
                  },
                  {
                    icon: Users,
                    title: "Trusted connections",
                    sub: "Family and selected contacts",
                  },
                  {
                    icon: LockKeyhole,
                    title: "Consent and preferences",
                    sub: "Control what you share",
                  },
                  {
                    icon: MapPin,
                    title: "Safety activities",
                    sub: "Location and check-ins",
                  },
                  {
                    icon: BellRing,
                    title: "Events and updates",
                    sub: "Actual delivery status",
                  },
                ].map((item, index) => {
                  const Icon = item.icon;

                  return (
                    <div
                      key={item.title}
                      className="how-it-works-step relative flex items-center gap-4 rounded-xl border border-slate-100 bg-white p-3 transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none dark:border-slate-800 dark:bg-slate-950 dark:hover:border-teal-800"
                      style={{ animationDelay: `${index * 120}ms` }}
                    >
                      <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-teal-100 bg-teal-50 text-teal-800 dark:border-teal-900 dark:bg-teal-950 dark:text-teal-300">
                        <Icon className="h-5 w-5" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {item.sub}
                        </p>
                      </div>

                      <span className="font-mono text-xs font-bold text-slate-300 dark:text-slate-600">
                        0{index + 1}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 flex items-center gap-3 rounded-xl bg-teal-50/80 p-3 dark:bg-teal-950/40">
                <ShieldCheck className="h-5 w-5 shrink-0 text-teal-700 dark:text-teal-400" />
                <p className="text-xs leading-5 text-teal-900 dark:text-teal-200">
                  You decide what to share, with whom and for how long.
                </p>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* GETTING STARTED */}
      <section
        id="getting-started"
        className="mx-auto max-w-7xl scroll-mt-24 px-5 py-14 sm:px-8 sm:py-16"
      >
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-400">
            Getting started
          </p>

          <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
            Five steps to get started with HumanSafety
          </h2>

          <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-400 sm:text-base">
            Follow the process below to set up your account, organize
            your safety network and understand how the available
            features work together.
          </p>
        </div>

        <div className="mt-9 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {steps.map(({ number, icon: Icon, title, description, details }) => (
            <article
              key={number}
              className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition duration-200 hover:-translate-y-1 hover:border-teal-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-teal-700 sm:p-6"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-800 transition group-hover:bg-teal-700 group-hover:text-white dark:bg-teal-950 dark:text-teal-300 dark:group-hover:bg-teal-600 dark:group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="font-mono text-xs font-bold tracking-wider text-slate-400 dark:text-slate-500">
                  STEP {number}
                </span>
              </div>

              <h3 className="mt-5 text-base font-bold text-slate-950 dark:text-white">
                {title}
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                {description}
              </p>

              <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
                {details.map((detail) => (
                  <li
                    key={detail}
                    className="flex items-start gap-2.5"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
                    <span className="text-xs leading-5 text-slate-600 dark:text-slate-400">
                      {detail}
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* EVERYDAY TOOLS */}
      <section className="border-y border-slate-200/80 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-400">
              Everyday safety tools
            </p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              What can you do with HumanSafety?
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-400">
              Use individual capabilities when they are relevant.
              You do not need to enable every type of sharing or
              notification to use the platform.
            </p>
          </div>

          <div className="mt-9 grid gap-4 sm:grid-cols-2">
            {dailyTools.map(({ icon: Icon, title, description, note, href, link }) => (
              <article
                key={title}
                className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-teal-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-950 sm:p-6"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                  <Icon className="h-5 w-5" />
                </div>

                <h3 className="mt-4 text-base font-bold text-slate-950 dark:text-white">
                  {title}
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                  {description}
                </p>

                <div className="mt-4 rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
                  <p className="text-xs leading-5 text-slate-600 dark:text-slate-400">
                    <strong className="text-slate-800 dark:text-slate-200">
                      Important:{" "}
                    </strong>
                    {note}
                  </p>
                </div>

                <Link
                  href={href}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 transition hover:text-teal-900 dark:text-teal-400 dark:hover:text-teal-300"
                >
                  {link}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* SOS WORKFLOW */}
      <section className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
        <div className="grid items-start gap-9 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-400">
              Emergency event workflow
            </p>

            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              Understand what happens when you create an SOS event.
            </h2>

            <p className="mt-4 text-sm leading-7 text-slate-600 dark:text-slate-400">
              An SOS event is a user-initiated safety notification.
              The system records the event and processes notifications
              through the channels that have actually been configured.
            </p>

            <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900 dark:bg-amber-950/30">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-700 dark:text-amber-400" />
                <h3 className="text-sm font-bold text-amber-950 dark:text-amber-200">
                  Do not wait for app notifications
                </h3>
              </div>
              <p className="mt-2 text-xs leading-6 text-amber-900 dark:text-amber-200/80">
                HumanSafety does not automatically establish contact
                with police, ambulance or emergency dispatch services.
                For immediate help, contact the appropriate local
                emergency service directly.
              </p>
            </div>
          </div>

          <div className="relative space-y-3">
            {[
              {
                number: "01",
                title: "Create the emergency event",
                description:
                  "Select an appropriate category, provide relevant information and review the event before submitting.",
                icon: ShieldCheck,
              },
              {
                number: "02",
                title: "Select trusted recipients",
                description:
                  "The event is processed for the permitted recipients and configured communication channels.",
                icon: Users,
              },
              {
                number: "03",
                title: "Review delivery progress",
                description:
                  "Check whether the notification is queued, sent, delivered or explicitly acknowledged.",
                icon: BellRing,
              },
              {
                number: "04",
                title: "Update or close the event",
                description:
                  "Review available updates and close or resolve the event according to its actual status.",
                icon: CheckCircle2,
              },
            ].map(({ number, title, description, icon: Icon }) => (
              <article
                key={number}
                className="flex gap-4 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-teal-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900/70 sm:p-5"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                  <Icon className="h-5 w-5" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-teal-700 dark:text-teal-400">
                      {number}
                    </span>
                    <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                      {title}
                    </h3>
                  </div>
                  <p className="mt-1.5 text-xs leading-6 text-slate-600 dark:text-slate-400 sm:text-sm">
                    {description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* NOTIFICATION STATUS */}
      <section className="border-y border-slate-200/80 bg-[#f6faf8] dark:border-slate-800 dark:bg-slate-900/50">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
          <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-400">
                Transparent notifications
              </p>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
                Four different states. Four different meanings.
              </h2>
              <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-400">
                A request being created is not the same as a message
                being delivered. Understanding these stages helps
                prevent false assumptions during important situations.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {deliveryStages.map((stage, index) => (
                <article
                  key={stage.label}
                  className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${stage.color}`} />
                    <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                      {stage.label}
                    </h3>
                    <span className="ml-auto font-mono text-[11px] text-slate-400">
                      0{index + 1}
                    </span>
                  </div>

                  <p className="mt-2 text-xs leading-6 text-slate-600 dark:text-slate-400 sm:text-sm">
                    {stage.description}
                  </p>
                </article>
              ))}
            </div>
          </div>

          <div className="mt-6 flex gap-3 rounded-xl border border-teal-200 bg-white p-4 dark:border-teal-900 dark:bg-slate-950">
            <Eye className="mt-0.5 h-5 w-5 shrink-0 text-teal-700 dark:text-teal-400" />
            <p className="text-xs leading-6 text-slate-600 dark:text-slate-400 sm:text-sm">
              Delivery and acknowledgment are shown only when the
              relevant communication provider or recipient supplies
              the corresponding confirmation. A delivered message
              does not prove that assistance has been provided.
            </p>
          </div>
        </div>
      </section>

      {/* ORGANIZATION PROCESS */}
      <section className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
        <div className="grid items-center gap-9 lg:grid-cols-[1fr_1fr] lg:gap-14">
          <div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
              <Building2 className="h-5 w-5" />
            </div>

            <p className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-400">
              Community support
            </p>

            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              Connect with reviewed support organizations.
            </h2>

            <p className="mt-4 text-sm leading-7 text-slate-600 dark:text-slate-400">
              HumanSafety includes an organization network for relevant
              service providers. People can explore organization details,
              understand listed services and submit a request when the
              service is available.
            </p>

            <Link
              href="/organizations"
              className="mt-6 inline-flex h-10 items-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              Explore organizations
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h3 className="text-sm font-bold text-slate-950 dark:text-white">
              Organization request journey
            </h3>

            <div className="mt-5 space-y-3">
              {[
                {
                  icon: Eye,
                  title: "Explore the organization",
                  text: "Review its profile, service scope and available information.",
                },
                {
                  icon: ClipboardListIcon,
                  title: "Submit a service request",
                  text: "Provide only the information required for the request.",
                },
                {
                  icon: UserRoundCheck,
                  title: "Organization reviews",
                  text: "The organization may accept, decline or request further information.",
                },
                {
                  icon: RefreshCw,
                  title: "Follow request status",
                  text: "Review available status updates and request history.",
                },
              ].map(({ icon: Icon, title, text }, index) => (
                <div
                  key={title}
                  className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] font-bold text-teal-700 dark:text-teal-400">
                        0{index + 1}
                      </span>
                      <h4 className="text-xs font-bold text-slate-950 dark:text-white">
                        {title}
                      </h4>
                    </div>
                    <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-400">
                      {text}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECURITY AND ACCOUNT SUPPORT */}
      <section className="border-y border-slate-200/80 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-14">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-400">
              Account and privacy
            </p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              Your information remains under your control.
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-400">
              Review your permissions and account settings regularly.
              Security and privacy controls are an essential part
              of using any safety platform.
            </p>
          </div>

          <div className="mt-7 grid gap-4 md:grid-cols-3">
            <article className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
              <KeyRound className="h-5 w-5 text-teal-700 dark:text-teal-400" />
              <h3 className="mt-3 text-sm font-bold text-slate-950 dark:text-white">
                Secure account access
              </h3>
              <p className="mt-2 text-xs leading-6 text-slate-600 dark:text-slate-400">
                Use a strong password, protect your verification codes
                and use account recovery only through trusted channels.
              </p>
            </article>

            <article className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
              <LockKeyhole className="h-5 w-5 text-teal-700 dark:text-teal-400" />
              <h3 className="mt-3 text-sm font-bold text-slate-950 dark:text-white">
                Manage access permissions
              </h3>
              <p className="mt-2 text-xs leading-6 text-slate-600 dark:text-slate-400">
                Review trusted contacts, family membership and location
                sharing permissions independently.
              </p>
            </article>

            <article className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
              <MessageCircle className="h-5 w-5 text-teal-700 dark:text-teal-400" />
              <h3 className="mt-3 text-sm font-bold text-slate-950 dark:text-white">
                Get help when needed
              </h3>
              <p className="mt-2 text-xs leading-6 text-slate-600 dark:text-slate-400">
                Use the support channel for account questions, platform
                issues and general enquiries.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* EMERGENCY DISCLAIMER */}
      <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-14">
        <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-5 dark:border-amber-900/60 dark:bg-amber-950/30 sm:p-6">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
          <div>
            <h2 className="text-sm font-bold text-slate-950 dark:text-amber-100">
              Important emergency information
            </h2>
            <p className="mt-2 text-xs leading-6 text-slate-700 dark:text-amber-200/80 sm:text-sm">
              HumanSafety is not an emergency dispatch service. An SOS
              event does not confirm that police, ambulance or another
              emergency service has been contacted. If immediate help
              is required, contact the appropriate local emergency
              service directly.
            </p>
            <Link
              href="/emergency-disclaimer"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 transition hover:text-teal-950 dark:text-teal-400 dark:hover:text-teal-300 sm:text-sm"
            >
              Read the complete emergency disclaimer
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="border-t border-slate-800 bg-slate-950 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-12 sm:px-8 sm:py-14 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-wider text-teal-300">
              Take the next step
            </p>
            <h2 className="mt-2 text-xl font-bold tracking-tight text-white sm:text-2xl">
              Explore what HumanSafety can do.
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-300">
              Learn more about the platform, its safety capabilities
              and the principles behind its design.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/features"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-600 px-4 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Explore features
            </Link>

            <Link
              href="/contact"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-slate-950 transition hover:bg-teal-50"
            >
              Contact us
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

function ClipboardListIcon({ className }: { className?: string }) {
  return <Workflow className={className} />;
}
