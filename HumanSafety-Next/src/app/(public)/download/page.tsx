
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
import { DownloadReleaseCard } from "@/components/public/DownloadReleaseCard";
import { SITE } from "@/components/public/site-info";

export const metadata: Metadata = {
  title: "Download HumanSafety App",
  description:
    "Download the official HumanSafety Android app. Explore installation steps, requirements and app permissions.",
};

const requirements = [
  {
    title: "Android device",
    detail: SITE.minAndroid
      ? `${SITE.minAndroid} or newer`
      : "Android is currently our main supported platform.",
    icon: "01",
  },
  {
    title: "Mobile number",
    detail: "Required to verify your account securely.",
    icon: "02",
  },
  {
    title: "Internet connection",
    detail: "Recommended for account setup and alert delivery.",
    icon: "03",
  },
];

const permissions = [
  {
    title: "Location access",
    detail:
      "Adds your location to SOS alerts and enables location sharing that you choose to start.",
  },
  {
    title: "Notifications",
    detail:
      "Displays important safety alerts, SOS updates and countdown notifications.",
  },
  {
    title: "Motion sensors",
    detail:
      "Supports crash and fall detection and the optional shake trigger. The microphone is not used.",
  },
  {
    title: "Foreground service",
    detail:
      "Used only when optional protection mode is enabled, allowing supported detection features to continue with the screen off.",
  },
];

export default function DownloadPage() {
  return (
    <Page
      eyebrow="Official app download"
      title="Your safety. One tap away."
      description="Get HumanSafety on your Android device. Set up trusted contacts, configure permissions and test your SOS before you need it."
      actions={{
        primary: {
          label: "Get the latest version",
          href: "#release",
        },
        secondary: {
          label: "Installation guide",
          href: "#install",
        },
      }}
    >
      {/* Official Release */}
      <Section id="release" title="Get HumanSafety">
        <div className="mx-auto max-w-3xl">
          <div className="mb-5 flex items-center gap-3">
            <span className="h-9 w-1 rounded-full bg-blue-600" />
            <div>
              <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                OFFICIAL RELEASE
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Always download from our official source.
              </p>
            </div>
          </div>

          <DownloadReleaseCard />

          <p className="mt-4 text-center text-xs leading-5 text-slate-500 dark:text-slate-400">
            Check the release version and installation details before
            installing.
          </p>
        </div>
      </Section>

      {/* Requirements */}
      <Section
        id="requirements"
        title="Before you download"
        intro="A few things to prepare for a smooth installation."
        subtle
      >
        <div className="grid gap-4 sm:grid-cols-3">
          {requirements.map((item) => (
            <article
              key={item.title}
              className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900"
            >
              <span className="text-xs font-bold tracking-widest text-blue-600 dark:text-blue-400">
                {item.icon}
              </span>
              <h3 className="mt-4 font-semibold text-slate-900 dark:text-white">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                {item.detail}
              </p>
            </article>
          ))}
        </div>
      </Section>

      {/* Installation */}
      <Section
        id="install"
        title="Install in five simple steps"
        intro="Follow these steps to get your account ready."
      >
        <Steps
          items={[
            {
              title: "Download the app",
              text: "Open the official release link above and download the latest available version.",
            },
            {
              title: "Install securely",
              text: "Open the downloaded file and follow your Android installation instructions. Install only from the official source.",
            },
            {
              title: "Create your account",
              text: "Enter your mobile number, verify the confirmation code and create your password.",
            },
            {
              title: "Connect trusted contacts",
              text: "Add the people you want to receive your safety alerts and ask them to accept.",
            },
            {
              title: "Test your SOS",
              text: "Practise the countdown and cancel the test so you understand how it works.",
            },
          ]}
        />
      </Section>

      {/* Permissions */}
      <Section
        id="permissions"
        title="Understand app permissions"
        intro="Every permission has a specific purpose. You remain in control of optional features."
        subtle
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {permissions.map((item, index) => (
            <article
              key={item.title}
              className="flex gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-sm font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                {index + 1}
              </span>

              <div>
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">
                  {item.detail}
                </p>
              </div>
            </article>
          ))}
        </div>

        <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
          You can manage permissions through your device settings.
        </p>
      </Section>

      {/* Platform information */}
      <Section id="iphone" narrow>
        <Callout title="Using HumanSafety on iPhone">
          <p>
            iPhone support is currently limited. The volume-button gesture
            works only while the app is open, and push notifications are
            not ready yet.
          </p>
        </Callout>
      </Section>

      {/* Safety reminder */}
      <Section id="safety" narrow subtle>
        <Callout title="Important safety reminder" tone="emergency">
          <p>
            HumanSafety does not replace emergency services. Alerts may be
            delayed or fail depending on device and network conditions.
            In an emergency, call 112 first.
          </p>
          <a href="tel:112" className="inline-flex font-semibold underline">
            Call emergency services · 112
          </a>
        </Callout>
      </Section>

      {/* Related resources */}
      <Section id="resources" title="Explore more">
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              title: "How it works",
              text: "Understand SOS, alerts and safety updates.",
              href: "/how-it-works",
            },
            {
              title: "Safety guide",
              text: "Learn how to prepare before an emergency.",
              href: "/safety-guide",
            },
            {
              title: "Privacy policy",
              text: "Understand how your information is handled.",
              href: "/privacy-policy",
            },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group rounded-xl border border-slate-200 bg-white p-5 transition-all hover:border-blue-400 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500"
            >
              <h3 className="font-semibold text-slate-900 group-hover:text-blue-700 dark:text-white dark:group-hover:text-blue-400">
                {item.title}
                <span className="ml-2">↗</span>
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                {item.text}
              </p>
            </Link>
          ))}
        </div>
      </Section>

      <CtaBand
        title="Get ready before you need help."
        text="Install HumanSafety, connect your trusted contacts and practise your SOS countdown today."
        primary={{
          label: "Download the app",
          href: "#release",
        }}
        secondary={{
          label: "Contact support",
          href: "/contact",
        }}
      />
    </Page>
  );
}
