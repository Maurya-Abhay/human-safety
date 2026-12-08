import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/public/PageHero";

export const metadata: Metadata = {
  title: "Help and Support",
  description: "Get help with HumanSafety: emergencies, account and privacy requests, directory corrections, organization questions and reporting abuse.",
};

const topics = [
  { title: "In an emergency", body: "HumanSafety does not replace emergency services. If someone is in immediate danger, call your local emergency number first (112 in India).", links: [["Find nearby hospitals, police and more", "/emergency-directory"], ["Emergency safety guide", "/safety-guide"]] },
  { title: "Using the app", body: "Learn how SOS, trusted contacts, family sharing, check-ins and offline emergency work.", links: [["How it works", "/how-it-works"], ["Features", "/features"], ["Frequently asked questions", "/faq"]] },
  { title: "Account, privacy and your data", body: "You can export your data, review consents and request account deletion from the app’s settings. Read how we handle your information.", links: [["Privacy policy", "/privacy-policy"], ["Terms of service", "/terms"]] },
  { title: "Incorrect directory listing", body: "Spotted a wrong phone number, address or a closed place? Use “Report a problem” on any listing in the directory. For OpenStreetMap listings you can also correct the source map directly.", links: [["Open the emergency directory", "/emergency-directory"]] },
  { title: "Organizations", body: "Hospitals, ambulance services, police and help desks can apply to be verified. Applications are reviewed by our team.", links: [["Organization information and application", "/organizations"]] },
  { title: "Report abuse or a safety concern", body: "Use Report in the app for family, community-support or incident issues so moderators can review them. For anything urgent, contact emergency services first.", links: [["Contact the support team", "/contact"]] },
] as const;

export default function HelpPage() {
  return (
    <div className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PageHero eyebrow="Support centre" title="Help and support" description="Find the right place to get help, report a problem or ask a question." />
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-10 sm:px-6">
        {topics.map((topic) => (
          <section key={topic.title} className="rounded-xl border border-slate-200 p-5 dark:border-slate-800" aria-labelledby={`help-${topic.title.replace(/\W+/g, "-").toLowerCase()}`}>
            <h2 id={`help-${topic.title.replace(/\W+/g, "-").toLowerCase()}`} className="text-lg font-bold">{topic.title}</h2>
            <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{topic.body}</p>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              {topic.links.map(([label, href]) => <li key={href}><Link href={href} className="font-medium text-teal-800 underline dark:text-teal-300">{label}</Link></li>)}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
