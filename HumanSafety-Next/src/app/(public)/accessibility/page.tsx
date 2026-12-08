import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/public/PageHero";

export const metadata: Metadata = {
  title: "Accessibility",
  description: "HumanSafety’s accessibility commitments, current features and how to report an accessibility barrier.",
};

export default function AccessibilityPage() {
  return (
    <div className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PageHero eyebrow="Accessibility" title="Accessibility statement" description="Safety information should be usable by everyone. This page describes what we aim for and how to tell us about problems." />
      <div className="mx-auto max-w-3xl space-y-8 px-4 py-10 text-sm leading-6 sm:px-6">
        <section aria-labelledby="a11y-goal">
          <h2 id="a11y-goal" className="text-xl font-bold">Our goal</h2>
          <p className="mt-2 text-slate-700 dark:text-slate-300">We design the website and the mobile app to follow the Web Content Accessibility Guidelines (WCAG) 2.2 level AA. We run automated accessibility checks on our public pages, but automated checks do not find every issue, and we have not yet completed a full independent audit. We therefore do not claim full conformance.</p>
        </section>
        <section aria-labelledby="a11y-features">
          <h2 id="a11y-features" className="text-xl font-bold">What we do</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-700 dark:text-slate-300">
            <li>Pages work on phones, tablets and desktops, and support light and dark appearance.</li>
            <li>Controls can be used with a keyboard and have visible focus and text labels.</li>
            <li>Status and error messages are announced to screen readers where supported.</li>
            <li>Emergency phone numbers are real links so one tap or click starts a call.</li>
            <li>The mobile app is available in English and Hindi, and the public directory does not require an account.</li>
          </ul>
        </section>
        <section aria-labelledby="a11y-limits">
          <h2 id="a11y-limits" className="text-xl font-bold">Known limitations</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-700 dark:text-slate-300">
            <li>Embedded OpenStreetMap maps are provided by a third party and are only partly accessible. Every listing also shows its address, distance and phone number as text.</li>
            <li>Third-party OpenStreetMap place names and details are written by volunteers and may be incomplete or in another language.</li>
            <li>Screen-reader testing of the mobile app on all devices is still in progress.</li>
          </ul>
        </section>
        <section aria-labelledby="a11y-contact">
          <h2 id="a11y-contact" className="text-xl font-bold">Report a barrier</h2>
          <p className="mt-2 text-slate-700 dark:text-slate-300">If something is hard to use, please <Link href="/contact" className="font-medium text-teal-800 underline dark:text-teal-300">contact us</Link> and describe the page, the device or assistive technology you use, and what went wrong. In an emergency, call your local emergency number instead.</p>
        </section>
      </div>
    </div>
  );
}
