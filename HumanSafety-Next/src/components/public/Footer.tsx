import Image from "next/image";
import Link from "next/link";

const footerGroups = [
  {
    title: "Explore",
    links: [
      ["About", "/about"],
      ["Features", "/features"],
      ["How it works", "/how-it-works"],
      ["Safety guide", "/safety-guide"],
    ],
  },
  {
    title: "Community",
    links: [
      ["Organizations", "/organizations"],
      ["Emergency directory", "/emergency-directory"],
      ["Pricing", "/pricing"],
      ["Download", "/download"],
      ["FAQ", "/faq"],
      ["Help and support", "/help"],
    ],
  },
  {
    title: "Information",
    links: [
      ["Contact", "/contact"],
      ["Privacy policy", "/privacy-policy"],
      ["Terms of service", "/terms"],
      ["Emergency disclaimer", "/emergency-disclaimer"],
      ["Accessibility", "/accessibility"],
    ],
  },
] as const;

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800/90 dark:bg-slate-950 dark:text-slate-400">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.25fr_2fr]">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-slate-950 dark:text-white"
            aria-label="HumanSafety home"
          >
            <Image
              src="/light-logo.webp"
              alt=""
              width={40}
              height={40}
              sizes="40px"
              className="h-10 w-10 shrink-0 rounded-xl object-cover ring-1 ring-slate-200/70 dark:hidden"
            />
            <Image
              src="/dark-logo.webp"
              alt=""
              width={40}
              height={40}
              sizes="40px"
              className="hidden h-10 w-10 shrink-0 rounded-xl object-cover ring-1 ring-slate-700 dark:block"
            />
            <span className="text-[15px] font-bold tracking-tight">
              Human<span className="text-teal-700 dark:text-teal-400">Safety</span>
            </span>
          </Link>

          <p className="mt-3 max-w-xs text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Consent-based safety tools for people, families and communities.
            Stay connected while keeping control of what you share.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
          {footerGroups.map((group) => (
            <div key={group.title}>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-200">
                {group.title}
              </h2>

              <ul className="mt-3 space-y-2">
                {group.links.map(([label, href]) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="text-[13px] text-slate-600 transition hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-300"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-slate-200/80 dark:border-slate-800/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} HumanSafety. All rights reserved.</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5">
            <Link
              href="/privacy-policy"
              className="transition hover:text-slate-900 dark:hover:text-white"
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              className="transition hover:text-slate-900 dark:hover:text-white"
            >
              Terms
            </Link>
            <Link
              href="/admin-login"
              className="transition hover:text-slate-900 dark:hover:text-white"
            >
              Login
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}