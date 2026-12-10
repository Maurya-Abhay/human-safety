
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
  title: "Accessibility",
  description:
    "Our accessibility goals, what we do, known limitations and how to report a barrier.",
};

const ACCESSIBILITY_FEATURES = [
  {
    icon: "📱",
    title: "Responsive experience",
    text: "Pages work across phones, tablets and desktops, in light and dark appearance.",
  },
  {
    icon: "⌨️",
    title: "Keyboard navigation",
    text: "Controls support keyboard interaction, visible focus and text labels.",
  },
  {
    icon: "🔊",
    title: "Screen reader support",
    text: "Status and error messages are announced to screen readers where supported.",
  },
  {
    icon: "📞",
    title: "Quick emergency access",
    text: "Emergency numbers use real links, allowing users to start a call with one tap.",
  },
  {
    icon: "✨",
    title: "Reduced motion",
    text: "Animations respect the device's reduce motion preference.",
  },
  {
    icon: "🌐",
    title: "Multiple languages",
    text: "The app is available in English, Hindi and Hinglish.",
  },
];

const LIMITATIONS = [
  "OpenStreetMap maps are provided by a third party and are only partly accessible. Every listing also shows its address and phone number as text.",
  "Place names from OpenStreetMap are written by volunteers and can be incomplete or in another language.",
  "Screen-reader testing of the app on all devices is still in progress.",
];

export default function AccessibilityPage() {
  return (
    <Page
      eyebrow="Accessibility & Inclusion"
      title="Safety should be accessible to everyone."
      description="We want every person to access important safety information, understand their options and use HumanSafety with confidence."
    >
      {/* Accessibility commitment */}
      <Section id="commitment" title="Our accessibility commitment" narrow>
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5 dark:border-blue-900/50 dark:bg-blue-950/20 sm:p-6">
          <div className="mb-3 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-xl dark:bg-blue-900/50">
              ♿
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white">
                Built with inclusion in mind
              </h3>
              <p className="text-xs text-blue-700 dark:text-blue-300">
                Our ongoing accessibility goal
              </p>
            </div>
          </div>

          <p className="text-sm leading-7 text-slate-700 dark:text-slate-300">
            We aim to follow WCAG 2.2 Level AA on the website and the app.
            We run automated checks, but they do not find every issue.
            We have not completed a full independent audit, so we do not
            claim full conformance.
          </p>
        </div>
      </Section>

      {/* Accessibility features */}
      <Section
        id="features"
        title="What we do"
        subtle
        intro="We work to make the experience easier to navigate, understand and use."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ACCESSIBILITY_FEATURES.map((feature) => (
            <article
              key={feature.title}
              className="rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-blue-200 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-900"
            >
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-xl dark:bg-blue-950/50">
                {feature.icon}
              </div>

              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {feature.title}
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                {feature.text}
              </p>
            </article>
          ))}
        </div>
      </Section>

      {/* Limitations */}
      <Section id="limitations" title="Known limitations">
        <Callout title="Areas we are still improving">
          <p>
            Some parts of the experience depend on third-party services
            and device capabilities. We are continuing to improve
            accessibility across supported platforms.
          </p>
        </Callout>

        <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <Bullets items={LIMITATIONS} />
        </div>
      </Section>

      {/* Feedback */}
      <Section
        id="feedback"
        title="Help us improve accessibility"
        narrow
        subtle
      >
        <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-5 dark:border-blue-900/50 dark:bg-blue-950/20 sm:p-6">
          <div className="mb-3 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-xl dark:bg-blue-900/50">
              💬
            </div>

            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white">
                Report an accessibility barrier
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Your feedback helps us improve.
              </p>
            </div>
          </div>

          <p className="mb-5 text-sm leading-6 text-slate-700 dark:text-slate-300">
            Tell us which page you were using, your device or assistive
            technology, and what went wrong. Our team can use these
            details to investigate the issue.
          </p>

          <Link
            href="/contact"
            className={`${linkClass} inline-flex items-center justify-center rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white no-underline transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500`}
          >
            Contact our team
            <span className="ml-2" aria-hidden="true">→</span>
          </Link>
        </div>
      </Section>

      {/* Emergency reminder */}
      <Section id="emergency" narrow>
        <Callout title="Need emergency assistance?">
          <p>
            Do not wait for an accessibility support response during
            an emergency. Call your local emergency number immediately.
          </p>
        </Callout>
      </Section>
    </Page>
  );
}
