
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Smartphone,
  ShieldCheck,
  Users,
  MapPin,
  Settings2,
  Clock3,
  Radio,
  CheckCircle2,
  AlertCircle,
  Send,
  Eye,
  XCircle,
  Building2,
  LockKeyhole,
} from "lucide-react";

import {
  Callout,
  CtaBand,
  Page,
  Section,
  linkClass,
} from "@/components/public/ui";

export const metadata: Metadata = {
  title: "How HumanSafety Works",
  description:
    "Understand how to set up HumanSafety, send an SOS, receive safety updates and manage your privacy.",
};

const setupSteps = [
  {
    icon: Smartphone,
    title: "Install the app",
    text: "Download HumanSafety using the official download page.",
  },
  {
    icon: ShieldCheck,
    title: "Verify your account",
    text: "Register with your phone number and password, then complete verification.",
  },
  {
    icon: Users,
    title: "Add trusted contacts",
    text: "Choose the people who should receive your safety alerts.",
  },
  {
    icon: Settings2,
    title: "Set your permissions",
    text: "Configure location, family sharing and automatic alerts separately.",
  },
  {
    icon: CheckCircle2,
    title: "Test your SOS",
    text: "Practise the countdown and cancellation process before you need it.",
  },
];

const sosSteps = [
  {
    icon: Clock3,
    number: "01",
    title: "Countdown starts",
    text: "Hold SOS or use a supported trigger. The countdown gives you time to cancel.",
  },
  {
    icon: Send,
    number: "02",
    title: "Alert is sent",
    text: "Confirm the alert or tap Send now. Offline alerts wait for connectivity.",
  },
  {
    icon: Radio,
    number: "03",
    title: "Contacts are notified",
    text: "Your selected contacts receive alerts through supported delivery channels.",
  },
  {
    icon: MapPin,
    number: "04",
    title: "Location is shared",
    text: "Selected contacts can access your private location link while SOS is active.",
  },
  {
    icon: Eye,
    number: "05",
    title: "Responses appear",
    text: "View responses from contacts and eligible organizations in the app.",
  },
  {
    icon: CheckCircle2,
    number: "06",
    title: "SOS is resolved",
    text: "End the SOS when appropriate. Its active location-sharing link stops working.",
  },
];

const statusItems = [
  {
    icon: Clock3,
    title: "Sending",
    description: "The alert is being processed or waiting for connectivity.",
    color: "text-blue-700 bg-blue-50 dark:text-blue-300 dark:bg-blue-950/50",
  },
  {
    icon: Send,
    title: "Sent",
    description: "The alert reached our servers and was handed to the delivery service.",
    color: "text-indigo-700 bg-indigo-50 dark:text-indigo-300 dark:bg-indigo-950/50",
  },
  {
    icon: CheckCircle2,
    title: "Delivered or seen",
    description: "A contact's app confirmed receipt or opened the alert.",
    color: "text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/40",
  },
  {
    icon: AlertCircle,
    title: "Failed or waiting",
    description: "Delivery has not succeeded. The app displays the current status.",
    color: "text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-950/40",
  },
];

function ProcessStep({
  icon: Icon,
  number,
  title,
  text,
}: {
  icon: React.ElementType;
  number: string;
  title: string;
  text: string;
}) {
  return (
    <article className="relative rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold tracking-widest text-blue-700 dark:text-blue-400">
          {number}
        </span>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
          <Icon size={19} strokeWidth={1.8} />
        </div>
      </div>

      <h3 className="mt-5 text-base font-semibold text-slate-950 dark:text-white">
        {title}
      </h3>

      <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
        {text}
      </p>
    </article>
  );
}

export default function HowItWorksPage() {
  return (
    <Page
      eyebrow="How HumanSafety works"
      title="A clearer way to stay connected when it matters."
      description="Set up your trusted circle, understand the SOS process and stay informed about every safety update."
      actions={{
        primary: {
          label: "Download the app",
          href: "/download",
        },
        secondary: {
          label: "Explore features",
          href: "/features",
        },
      }}
    >
      {/* Setup process */}
      <Section
        id="setup"
        title="Get started in five steps"
        intro="A simple setup process helps prepare your safety circle."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {setupSteps.map((step, index) => (
            <article
              key={step.title}
              className="relative rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-700 dark:text-blue-400">
                  STEP 0{index + 1}
                </span>
                <step.icon
                  size={20}
                  className="text-blue-700 dark:text-blue-300"
                  strokeWidth={1.8}
                />
              </div>

              <h3 className="mt-5 text-sm font-semibold text-slate-950 dark:text-white">
                {step.title}
              </h3>

              <p className="mt-2 text-xs leading-6 text-slate-600 dark:text-slate-300">
                {step.text}
              </p>
            </article>
          ))}
        </div>
      </Section>

      {/* SOS workflow */}
      <Section
        id="sos"
        title="What happens when you send SOS"
        intro="Follow the alert from its initial countdown to the final status."
        subtle
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sosSteps.map((step) => (
            <ProcessStep key={step.number} {...step} />
          ))}
        </div>

        <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50/70 p-5 dark:border-blue-900/60 dark:bg-blue-950/30">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 shrink-0 text-blue-700 dark:text-blue-300" size={21} />
            <div>
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                Your SOS, your control
              </h3>
              <p className="mt-1 text-sm leading-6 text-slate-700 dark:text-slate-300">
                Every supported SOS trigger starts with a countdown. You can
                cancel an accidental trigger before the alert is sent.
              </p>
            </div>
          </div>
        </div>
      </Section>

      {/* Status explanation */}
      <Section
        id="statuses"
        title="Understand your alert status"
        intro="Each status describes a specific delivery stage. Sent does not mean someone has received or responded to your alert."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {statusItems.map((item) => (
            <article
              key={item.title}
              className="flex gap-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
            >
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${item.color}`}>
                <item.icon size={19} />
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  {item.description}
                </p>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-5">
          <Callout title="Important emergency reminder" tone="emergency">
            <p>
              HumanSafety does not confirm that emergency help is on the way.
              Do not wait for an app notification or response. In danger,
              call 112 first.
            </p>
          </Callout>
        </div>
      </Section>

      {/* Permissions */}
      <Section
        id="permissions"
        title="Location and family permissions"
        intro="Your connections do not automatically get access to your location."
        subtle
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
              <Users size={20} />
            </div>

            <h3 className="mt-4 font-semibold text-slate-950 dark:text-white">
              Family sharing
            </h3>

            <p className="mt-2 text-sm leading-7 text-slate-600 dark:text-slate-300">
              Family membership does not grant location access. Location
              sharing, SOS alerts and check-in alerts require separate
              permissions.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
              <MapPin size={20} />
            </div>

            <h3 className="mt-4 font-semibold text-slate-950 dark:text-white">
              Location sharing
            </h3>

            <p className="mt-2 text-sm leading-7 text-slate-600 dark:text-slate-300">
              Choose the recipients and purpose of location sharing. Sharing
              has a time limit and can be stopped through the app.
            </p>
          </div>
        </div>
      </Section>

      {/* Organization workflow */}
      <Section
        id="organizations"
        title="How organization requests work"
      >
        <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr_auto_1fr] md:items-center">
          <ProcessStep
            number="01"
            icon={Building2}
            title="Choose permissions"
            text="Allow the organization categories and radius you want to use."
          />

          <div className="hidden justify-center text-blue-600 dark:text-blue-400 md:flex">
            <ArrowRight size={22} />
          </div>

          <ProcessStep
            number="02"
            icon={Radio}
            title="Request is shared"
            text="Eligible organizations receive the request and selected information."
          />

          <div className="hidden justify-center text-blue-600 dark:text-blue-400 md:flex">
            <ArrowRight size={22} />
          </div>

          <ProcessStep
            number="03"
            icon={Eye}
            title="View the response"
            text="An organization may accept, decline or never respond."
          />
        </div>

        <p className="mt-5 text-sm leading-7 text-slate-600 dark:text-slate-300">
          Organizations are reviewed by staff before being listed as verified.
          They are not emergency dispatch services.{" "}
          <Link href="/organizations" className={linkClass}>
            Learn about organizations
          </Link>.
        </p>
      </Section>

      {/* Privacy */}
      <Section
        id="privacy"
        title="Your information stays under your control"
        subtle
      >
        <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60 sm:flex-row sm:items-center">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
            <LockKeyhole size={22} />
          </div>

          <div className="flex-1">
            <h3 className="font-semibold text-slate-950 dark:text-white">
              Manage your personal information
            </h3>
            <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Review how your information is handled, export available data
              and request account deletion.
            </p>
          </div>

          <div className="flex flex-wrap gap-4 text-sm">
            <Link href="/privacy-policy" className={linkClass}>
              Privacy policy
            </Link>
            <Link href="/delete-account" className={linkClass}>
              Delete account
            </Link>
          </div>
        </div>
      </Section>

      {/* CTA */}
      <CtaBand
        title="Your safety circle starts here."
        text="Set up your trusted contacts, review your permissions and practise the SOS countdown."
        primary={{
          label: "Download HumanSafety",
          href: "/download",
        }}
        secondary={{
          label: "Read safety guide",
          href: "/safety-guide",
        }}
      />
    </Page>
  );
}
