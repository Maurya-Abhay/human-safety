"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { setPublicTheme, usePublicTheme } from "@/components/public/theme";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Download,
  Menu,
  MessageCircle,
  Moon,
  Sun,
  X,
} from "lucide-react";

const navLinks = [
  { label: "About", href: "/about" },
  { label: "Features", href: "/features" },
  { label: "How it works", href: "/how-it-works" },
  { label: "Organizations", href: "/organizations" },
  { label: "Emergency directory", href: "/emergency-directory" },
  { label: "Pricing", href: "/pricing" },
];

const resourceLinks = [
  { label: "Safety Guide", href: "/safety-guide" },
  { label: "Frequently Asked Questions", href: "/faq" },
  { label: "Help and Support", href: "/help" },
  { label: "Download App", href: "/download" },
];

const allLinks = [
  ...navLinks,
  ...resourceLinks,
  { label: "Contact", href: "/contact" },
];

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const theme = usePublicTheme();

  useEffect(() => {
    document.documentElement.dataset.publicTheme = theme;
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  function toggleTheme() {
    setPublicTheme(theme === "dark" ? "light" : "dark");
  }

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const resourcesActive = resourceLinks.some(({ href }) => isActive(href));

  useEffect(() => {
    if (!open) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [open]);

  const navClass = (href: string) =>
    `inline-flex h-8 items-center rounded-md px-2.5 text-[13px] font-medium transition-colors ${
      isActive(href)
        ? "bg-teal-50 text-teal-800 dark:bg-teal-950/80 dark:text-teal-300"
        : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white"
    }`;

  const closeMenu = () => setOpen(false);

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800/90 dark:bg-slate-950/95">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2.5 focus:z-[70] focus:rounded-md focus:bg-white focus:px-3.5 focus:py-2 focus:text-xs focus:font-semibold focus:text-slate-900 focus:shadow-md dark:focus:bg-slate-900 dark:focus:text-white"
      >
        Skip to content
      </a>

      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand */}
        <Link
          href="/"
          aria-label="HumanSafety home"
          className="inline-flex shrink-0 items-center gap-2"
        >
          <Image
            src={theme === "dark" ? "/dark-logo.webp" : "/light-logo.webp"}
            alt=""
            width={40}
            height={40}
            sizes="40px"
            priority
            className="h-10 w-10 shrink-0 rounded-lg object-cover ring-1 ring-slate-200/70 dark:ring-slate-700"
          />

          <span className="text-[15px] font-bold tracking-tight text-slate-950 dark:text-white">
            Human<span className="text-teal-700 dark:text-teal-400">Safety</span>
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav
          className="hidden items-center gap-0.5 lg:flex"
          aria-label="Primary navigation"
        >
          {navLinks.map(({ label, href }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={navClass(href)}
            >
              {label}
            </Link>
          ))}

          {/* Resources dropdown */}
          <details className="group relative">
            <summary
              className={`flex h-8 cursor-pointer list-none items-center gap-1 rounded-md px-2.5 text-[13px] font-medium transition-colors marker:hidden ${
                resourcesActive
                  ? "bg-teal-50 text-teal-800 dark:bg-teal-950/80 dark:text-teal-300"
                  : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white"
              }`}
            >
              <span>Resources</span>
              <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
            </summary>

            <div className="absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-800 dark:bg-slate-900">
              {resourceLinks.map(({ label, href }) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive(href) ? "page" : undefined}
                  className={`group/link flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-[13px] transition ${
                    isActive(href)
                      ? "bg-teal-50 font-semibold text-teal-800 dark:bg-teal-950/70 dark:text-teal-300"
                      : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {href === "/download" && (
                      <Download className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                    )}
                    {label}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-40 transition group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5 group-hover/link:opacity-100" />
                </Link>
              ))}
            </div>
          </details>
        </nav>

        {/* Desktop actions */}
        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 transition hover:border-slate-300 hover:bg-slate-100/80 hover:text-slate-950 dark:border-slate-800 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            {theme === "dark" ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>

          <Link
            href="/admin-login"
            className={`inline-flex h-8 items-center gap-1 rounded-md border px-3 text-[13px] font-medium transition ${
              pathname.startsWith("/admin")
                ? "border-teal-300 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950/70 dark:text-teal-300"
                : "border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-100/70 dark:border-slate-800 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800/70"
            }`}
          >
            Login
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>

          <Link
            href="/contact"
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-teal-700 px-3.5 text-[13px] font-medium text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            Contact
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Mobile controls */}
        <div className="flex items-center gap-1.5 lg:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 transition hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === "dark" ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="public-mobile-navigation"
            aria-label={open ? "Close navigation" : "Open navigation"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation */}
      <div
        id="public-mobile-navigation"
        className={`absolute left-0 right-0 top-full border-b border-slate-200 bg-white shadow-lg dark:border-slate-800 dark:bg-slate-950 lg:hidden ${
          open ? "block" : "hidden"
        }`}
      >
        <nav
          aria-label="Mobile navigation"
          className="mx-auto max-h-[calc(100dvh-56px)] max-w-6xl overflow-y-auto px-4 py-3.5 sm:px-6"
        >
          <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Navigation
          </p>

          <div className="grid gap-0.5">
            {allLinks.map(({ label, href }) => (
              <Link
                key={href}
                href={href}
                onClick={closeMenu}
                aria-current={isActive(href) ? "page" : undefined}
                className={`flex h-9 items-center justify-between rounded-md px-3 text-[13px] transition ${
                  isActive(href)
                    ? "bg-teal-50 font-semibold text-teal-800 dark:bg-teal-950/70 dark:text-teal-300"
                    : "text-slate-700 hover:bg-slate-100/80 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white"
                }`}
              >
                <span>{label}</span>
                {href === "/download" ? (
                  <Download className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                ) : (
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                )}
              </Link>
            ))}
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <Link
              href="/admin-login"
              onClick={closeMenu}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-slate-200 px-3 text-[13px] font-medium text-slate-700 transition hover:bg-slate-100/70 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/70"
            >
              Login
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>

            <Link
              href="/contact"
              onClick={closeMenu}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-teal-700 px-3 text-[13px] font-medium text-white transition hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Contact
            </Link>
          </div>

          <p className="mt-3 text-center text-[11px] text-slate-400 dark:text-slate-500">
            HumanSafety · Personal and family safety
          </p>
        </nav>
      </div>
    </header>
  );
}