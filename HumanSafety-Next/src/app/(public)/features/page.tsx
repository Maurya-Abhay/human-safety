
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ShieldCheck,
  Radio,
  Users,
  MapPin,
  Activity,
  Clock3,
  Building2,
  LockKeyhole,
  Languages,
  FileText,
  Smartphone,
} from "lucide-react";

import {
  Callout,
  Compare,
  CtaBand,
  Page,
  Section,
  linkClass,
} from "@/components/public/ui";

import { PLAN_LIMITS } from "@/components/public/site-info";

export const metadata: Metadata = {
  title: "Features | HumanSafety",
  description:
    "Explore HumanSafety SOS alerts, trusted contacts, location sharing, crash and fall detection, safety check-ins and organization support.",
};

const emergencyFeatures = [
  {
    number: "01",
    icon: ShieldCheck,
    title: "SOS with countdown",
    description:
      "Hold the SOS button to start a countdown. Cancel accidental triggers or send an alert immediately.",
    detail: "15-second default · Adjustable from 3–30 seconds",
  },
  {
    number: "02",
    icon: Radio,
    title: "Offline alert delivery",
    description:
      "If your phone loses connectivity, the alert stays in the outbox and is sent when the connection returns.",
    detail: "Automatic retry · Duplicate protection",
  },
  {
    number: "03",
    icon: Users,
    title: "Trusted contact alerts",
    description:
      "Notify selected contacts through supported channels. They can respond with Seen, Safe or Needs help.",
    detail: "App notifications · Supported SMS and email",
  },
  {
    number: "04",
    icon: MapPin,
    title: "Private emergency location",
    description:
      "Share a private location link with selected contacts while an SOS is active.",
    detail: "15-second refresh · Expires after 24 hours",
  },
  {
    number: "05",
    icon: Building2,
    title: "Organization alerts",
    description:
      "Notify eligible organizations you have allowed, based on their type and selected radius.",
    detail: "Permission-based · Not emergency dispatch",
  },
  {
    number: "06",
    icon: Smartphone,
    title: "Quick SOS triggers",
    description:
      "On supported Android devices, use volume-button gestures or optional shake detection to start SOS.",
    detail: "Countdown protection remains enabled",
  },
  {
    number: "07",
    icon: Activity,
    title: "Crash and fall detection",
    description:
      "Motion sensors can detect possible incidents and ask whether you are OK. Automatic alerts depend on your settings.",
    detail: "Motion sensors only · No microphone",
  },
  {
    number: "08",
    icon: Smartphone,
    title: "Android protection mode",
    description:
      "Optional background protection helps keep supported detection and gesture features available with the screen off.",
    detail: "Visible notification while active",
  },
];

const connectionFeatures = [
  {
    icon: Users,
    title: "Trusted contacts",
    description:
      "Add people you trust, manage invitations and control who receives your safety alerts.",
  },
  {
    icon: Users,
    title: "Family circles",
    description:
      "Create family groups with invitations and individual permissions. Membership alone never grants location access.",
  },
  {
    icon: MapPin,
    title: "Community support",
    description:
      "Connect with nearby community members using approximate distance and consent-based contact sharing.",
  },
];

const everydayFeatures = [
  {
    icon: Clock3,
    title: "Safety check-ins",
    description:
      "Schedule check-ins for journeys, commutes and everyday routines. Choose what happens when a check-in is missed.",
  },
  {
    icon: MapPin,
    title: "Location sharing",
    description:
      "Share your location for a specific purpose and duration. Review permissions and stop sharing whenever you want.",
  },
  {
    icon: FileText,
    title: "Incident reports",
    description:
      "Submit structured incident reports, request follow-up and track your support tickets.",
  },
  {
    icon: ShieldCheck,
    title: "Safety assistant",
    description:
      "Access general safety information, practical checklists and planning guidance.",
  },
];

const platformFeatures = [
  {
    icon: Building2,
    title: "Reviewed organizations",
    description:
      "Hospitals, clinics, ambulance services, police help desks and support points undergo staff review before receiving verified status.",
  },
  {
    icon: MapPin,
    title: "Emergency directory",
    description:
      "Browse verified listings, view available contact details and find nearby support points.",
    href: "/emergency-directory",
  },
  {
    icon: LockKeyhole,
    title: "Privacy controls",
    description:
      "Manage your account, export available personal data and request account deletion.",
  },
  {
    icon: Languages,
    title: "Multiple languages",
    description:
      "Use HumanSafety in English, Hindi and Hinglish.",
  },
];

function FeatureRow({
  number,
  icon: Icon,
  title,
  description,
  detail,
}: {
  number: string;
  icon: React.ElementType;
  title: string;
  description: string;
  detail: string;
}) {
  return (
    <article className="grid gap-4 border-b border-slate-200 py-6 last:border-0 dark:border-slate-800 sm:grid-cols-[52px_1fr] sm:gap-6">
      <div className="flex items-start justify-between sm:block">
        <span className="text-xs font-semibold tracking-widest text-blue-700 dark:text-blue-400">
          {number}
        </span>

        <div className="mt-0 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 sm:mt-3">
          <Icon size={20} strokeWidth={1.8} />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold tracking-tight text-slate-950 dark:text-white">
          {title}
        </h3>

        <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-600 dark:text-slate-300">
          {description}
        </p>

        <p className="mt-3 text-xs font-medium text-blue-700 dark:text-blue-400">
          {detail}
        </p>
      </div>
    </article>
  );
}

function FeatureTile({
  icon: Icon,
  title,
  description,
  href,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  href?: string;
}) {
  return (
    <article className="group rounded-xl border border-slate-200 bg-white p-5 transition-colors duration-200 hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-blue-800">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
        <Icon size={19} strokeWidth={1.8} />
      </div>

      <h3 className="mt-5 text-base font-semibold text-slate-950 dark:text-white">
        {title}
      </h3>

      <p className="mt-2 text-sm leading-7 text-slate-600 dark:text-slate-300">
        {description}
      </p>

      {href && (
        <Link
          href={href}
          className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-blue-700 underline underline-offset-4 hover:text-blue-900 dark:text-blue-300 dark:hover:text-blue-200"
        >
          Explore directory
          <ArrowRight size={14} />
        </Link>
      )}
    </article>
  );
}

export default function FeaturesPage() {
  return (
    <Page
      eyebrow="Platform capabilities"
      title="Everything you need to stay connected and informed."
      description="HumanSafety brings emergency alerts, trusted connections and everyday safety tools together, with clear permissions and privacy controls."
      actions={{
        primary: {
          label: "Download the app",
          href: "/download",
        },
        secondary: {
          label: "How it works",
          href: "/how-it-works",
        },
      }}
    >
      {/* Emergency features */}
      <Section
        id="emergency"
        title="Emergency response tools"
        intro="A clear process for starting alerts, notifying trusted people and sharing relevant information."
      >
        <div className="grid gap-x-12 lg:grid-cols-2">
          {emergencyFeatures.map((feature) => (
            <FeatureRow key={feature.number} {...feature} />
          ))}
        </div>
      </Section>

      {/* Trusted network */}
      <Section
        id="connections"
        title="Your trusted network"
        intro="Build the connections that matter, with permissions you control."
        subtle
      >
        <div className="grid gap-4 md:grid-cols-3">
          {connectionFeatures.map((feature) => (
            <FeatureTile key={feature.title} {...feature} />
          ))}
        </div>
      </Section>

      {/* Everyday safety */}
      <Section
        id="everyday"
        title="Safety beyond emergencies"
        intro="Practical tools for daily routines, travel and personal awareness."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {everydayFeatures.map((feature) => (
            <FeatureTile key={feature.title} {...feature} />
          ))}
        </div>
      </Section>

      {/* Platform and privacy */}
      <Section
        id="platform"
        title="A connected safety platform"
        intro="Access reviewed support organizations, useful resources and account controls."
        subtle
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {platformFeatures.map((feature) => (
            <FeatureTile key={feature.title} {...feature} />
          ))}
        </div>
      </Section>

      {/* Plans */}
      <Section
        id="plans"
        title="Free and VIP plans"
        intro="Essential safety features remain available on the Free plan. VIP increases usage limits and adds convenience."
      >
        <Compare
          head={["Feature capacity", "Free", "VIP"]}
          rows={PLAN_LIMITS}
        />

        <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">
          <Link
            href="/pricing"
            className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900 dark:text-blue-300 dark:hover:text-blue-200"
          >
            View complete pricing details
          </Link>
        </p>
      </Section>

      {/* Limitations */}
      <Section id="limitations" narrow>
        <Callout title="Important platform limitations" tone="emergency">
          <p>
            Android is the primary supported platform. On iPhone, volume
            gestures work only while the app is open, and push notifications
            are not currently available.
          </p>

          <p>
            Crash and fall detection is best effort. Alerts may be delayed
            by device or network conditions. Organizations may decline or
            never see a request.
          </p>

          <p>
            HumanSafety is not an emergency service and does not dispatch
            emergency responders. In danger, call 112 first.
          </p>
        </Callout>
      </Section>

      {/* Final CTA */}
      <CtaBand
        title="Make your safety circle ready."
        text="Set up your trusted contacts, review your permissions and test the SOS countdown before you need it."
        primary={{
          label: "Download HumanSafety",
          href: "/download",
        }}
        secondary={{
          label: "Read the safety guide",
          href: "/safety-guide",
        }}
      />
    </Page>
  );
}
