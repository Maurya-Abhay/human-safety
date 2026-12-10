
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  ShieldCheck,
  Download,
  Heart,
  LockKeyhole,
  Mail,
} from "lucide-react";

const footerGroups = [
  {
    title: "Explore",
    description: "Discover HumanSafety",
    links: [
      ["About", "/about"],
      ["Features", "/features"],
      ["How it works", "/how-it-works"],
      ["Safety guide", "/safety-guide"],
    ],
  },
  {
    title: "Community",
    description: "Stay connected",
    links: [
      ["Organizations", "/organizations"],
      ["Emergency directory", "/emergency-directory"],
      ["Pricing", "/pricing"],
      ["Download app", "/download"],
      ["FAQ", "/faq"],
      ["Help and support", "/help"],
    ],
  },
  {
    title: "Information",
    description: "Policies and resources",
    links: [
      ["Contact", "/contact"],
      ["Privacy policy", "/privacy-policy"],
      ["Terms of service", "/terms"],
      ["Refund and cancellation", "/refund-policy"],
      ["Delete your account", "/delete-account"],
      ["Security", "/security"],
      ["Emergency disclaimer", "/emergency-disclaimer"],
      ["Accessibility", "/accessibility"],
    ],
  },
] as const;

export function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-slate-200/80 bg-[#F8FAFF] text-slate-600 dark:border-white/[0.07] dark:bg-[#081525] dark:text-slate-400">

      {/* Background decoration */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -right-40 -top-48 h-[420px] w-[420px] rounded-full bg-blue-500/[0.045] blur-3xl dark:bg-blue-500/[0.08]" />
        <div className="absolute -bottom-48 -left-40 h-[360px] w-[360px] rounded-full bg-indigo-500/[0.035] blur-3xl dark:bg-indigo-500/[0.06]" />
      </div>

      <div className="relative mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">

        {/* MAIN FOOTER */}
        <div className="grid gap-12 py-14 md:grid-cols-[1.1fr_2fr] lg:gap-20 lg:py-16">

          {/* BRAND SECTION */}
          <div className="max-w-sm">

            <Link
              href="/"
              aria-label="HumanSafety home"
              className="group inline-flex items-center gap-3"
            >
              <Image
                src="/light-logo.webp"
                alt=""
                width={46}
                height={46}
                sizes="46px"
                className="h-[46px] w-[46px] rounded-xl object-cover ring-1 ring-slate-200/80 transition group-hover:ring-blue-400/60 dark:hidden"
              />

              <Image
                src="/dark-logo.webp"
                alt=""
                width={46}
                height={46}
                sizes="46px"
                className="hidden h-[46px] w-[46px] rounded-xl object-cover ring-1 ring-white/10 transition group-hover:ring-blue-400/60 dark:block"
              />

              <span className="text-[21px] font-extrabold tracking-[-1px] text-slate-950 dark:text-white">
                Human<span className="text-blue-600 dark:text-blue-400">Safety</span>
              </span>
            </Link>

            <p className="mt-5 max-w-[320px] text-[13px] leading-7 text-slate-600 dark:text-slate-400">
              Consent-based safety tools for people, families and communities.
              Stay connected with the people you trust while keeping control
              of what you share.
            </p>

            {/* DOWNLOAD CTA */}
            <Link
              href="/download"
              className="group mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-4 text-[13px] font-semibold text-white shadow-[0_4px_16px_rgba(37,99,235,0.15)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-[0_8px_24px_rgba(37,99,235,0.22)] dark:bg-blue-500 dark:hover:bg-blue-400"
            >
              <Download className="h-4 w-4" />
              Download HumanSafety
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          {/* NAVIGATION COLUMNS */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 sm:gap-x-8">

            {footerGroups.map((group) => (
              <div key={group.title}>
                <h2 className="text-[12px] font-bold uppercase tracking-[0.13em] text-slate-900 dark:text-white">
                  {group.title}
                </h2>

                <p className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                  {group.description}
                </p>

                <ul className="mt-5 space-y-3">
                  {group.links.map(([label, href]) => (
                    <li key={href}>
                      <Link
                        href={href}
                        className="group inline-flex items-center gap-1 text-[12px] leading-5 text-slate-600 transition-colors duration-200 hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-300"
                      >
                        <span>{label}</span>
                        <ArrowUpRight className="h-3 w-3 shrink-0 -translate-y-0.5 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

          </div>
        </div>

        {/* BOTTOM BAR */}
        <div className="border-t border-slate-200/80 py-5 dark:border-white/[0.08]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

            <p className="text-[11px] text-slate-500 dark:text-slate-500">
              © {new Date().getFullYear()} HumanSafety. All rights reserved.
            </p>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link
                href="/privacy-policy"
                className="text-[11px] text-slate-500 transition hover:text-blue-700 dark:hover:text-blue-300"
              >
                Privacy
              </Link>

              <Link
                href="/terms"
                className="text-[11px] text-slate-500 transition hover:text-blue-700 dark:hover:text-blue-300"
              >
                Terms
              </Link>

              <Link
                href="/admin-login"
                className="text-[11px] text-slate-500 transition hover:text-blue-700 dark:hover:text-blue-300"
              >
                Login
              </Link>
            </div>

            <p className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-500">
              Made for safer connections
              <Heart className="h-3 w-3 fill-blue-500 text-blue-500" />
            </p>

          </div>
        </div>

      </div>
    </footer>
  );
}
