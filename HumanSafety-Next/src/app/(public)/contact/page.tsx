
import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Mail,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { Page } from "@/components/public/ui";
import { ContactForm } from "@/components/public/ContactForm";
import { ContactLines } from "@/components/public/ui";
import { SITE } from "@/components/public/site-info";

export const metadata: Metadata = {
  title: "Contact HumanSafety",
  description:
    "Contact HumanSafety for app support, partnerships, privacy and general enquiries.",
};

const topics = [
  "App and account support",
  "Organization partnerships",
  "Privacy and data requests",
  "Abuse and directory reports",
  "Press and media enquiries",
];

export default function ContactPage() {
  return (
    <Page
      eyebrow="Contact"
      title="Let's talk"
      description="Have a question? Send us a message and our team will get back to you."
    >
      <div className="mx-auto max-w-5xl px-4 pb-10 sm:px-6">
        {/* Emergency notice */}
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 dark:border-red-900/60 dark:bg-red-950/30">
          <AlertTriangle className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
          <p className="text-xs leading-5 text-red-800 dark:text-red-300 sm:text-sm">
            <strong>Emergency?</strong> This form is not monitored for emergencies.
            Call{" "}
            <a href="tel:112" className="font-bold underline">
              112
            </a>{" "}
            immediately.
          </p>
        </div>

        {/* Two-column layout */}
        <div className="grid items-start gap-5 lg:grid-cols-[0.8fr_1.2fr]">

          {/* Left: Information */}
          <aside className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                  <MessageCircle className="h-4 w-4" />
                </span>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  How can we help?
                </h2>
              </div>

              <ul className="space-y-2.5">
                {topics.map((topic) => (
                  <li
                    key={topic}
                    className="flex items-center gap-2 text-xs leading-5 text-slate-600 dark:text-slate-300"
                  >
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                    {topic}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center gap-2">
                <Mail className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Contact information
                </h2>
              </div>

              <ContactLines />

              <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                  {SITE.replyTime
                    ? `Expected response: ${SITE.replyTime}.`
                    : "Our team will respond as soon as possible."}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-xl bg-blue-50 p-3 dark:bg-blue-950/30">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
              <p className="text-xs leading-5 text-blue-800 dark:text-blue-300">
                Your enquiry details are handled according to our privacy policy.
                {" "}
                <Link
                  href="/privacy-policy"
                  className="font-semibold underline underline-offset-2"
                >
                  Learn more <ArrowRight className="inline h-3 w-3" />
                </Link>
              </p>
            </div>
          </aside>

          {/* Right: Contact form */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
            <div className="mb-4 border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Send us a message
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Complete the form below and submit your enquiry.
              </p>
            </div>

            <ContactForm />
          </section>
        </div>
      </div>
    </Page>
  );
}
