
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
  ShieldCheck,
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
  const theme = usePublicTheme();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const resourcesActive = resourceLinks.some(({ href }) => isActive(href));

  useEffect(() => {
    document.documentElement.dataset.publicTheme = theme;
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    if (!open) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const toggleTheme = () =>
    setPublicTheme(theme === "dark" ? "light" : "dark");

  const closeMenu = () => setOpen(false);

  const navClass = (href: string) =>
    `inline-flex h-9 items-center rounded-lg px-3 text-[13px] font-medium transition-colors duration-200 ${
      isActive(href)
        ? "bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300"
        : "text-slate-600 hover:bg-blue-50/70 hover:text-blue-700 dark:text-slate-300 dark:hover:bg-blue-400/[0.08] dark:hover:text-blue-300"
    }`;

  const iconButton =
    "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white/80 text-slate-600 transition-all duration-200 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:border-blue-400/40 dark:hover:bg-blue-400/10 dark:hover:text-blue-300";

  const primaryButton =
    "inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-[13px] font-semibold text-white shadow-[0_4px_14px_rgba(37,99,235,0.16)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-[0_7px_22px_rgba(37,99,235,0.24)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-500 dark:text-white dark:hover:bg-blue-400";

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-2xl dark:border-white/[0.07] dark:bg-[#081525]/95">

      {/* Subtle blue accent */}
      <div className="h-[2px] bg-gradient-to-r from-transparent via-blue-500 to-transparent opacity-70" />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-[80] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-slate-900"
      >
        Skip to content
      </a>

      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">

        {/* BRAND */}
        <Link
          href="/"
          aria-label="HumanSafety home"
          className="group flex shrink-0 items-center gap-2.5"
        >
          <Image
            src={theme === "dark" ? "/dark-logo.webp" : "/light-logo.webp"}
            alt=""
            width={42}
            height={42}
            sizes="42px"
            priority
            className="h-[42px] w-[42px] rounded-xl object-cover ring-1 ring-slate-200/70 transition-all duration-200 group-hover:ring-blue-400/60 dark:ring-white/10"
          />

          <span className="text-[18px] font-extrabold tracking-[-0.8px] text-slate-950 dark:text-white">
            Human<span className="text-blue-600 dark:text-blue-400">Safety</span>
            <span className="mt-0.5 block text-[9px] font-semibold tracking-[2px] text-slate-400 dark:text-slate-500">
              YOUR SAFETY. YOUR CONTROL.
            </span>
          </span>
        </Link>

        {/* DESKTOP NAVIGATION */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-0.5 xl:flex"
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

          {/* RESOURCES */}
          <div className="group relative">
            <button
              type="button"
              aria-haspopup="true"
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition-colors ${
                resourcesActive
                  ? "bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300"
                  : "text-slate-600 hover:bg-blue-50 hover:text-blue-700 dark:text-slate-300 dark:hover:bg-blue-400/[0.08] dark:hover:text-blue-300"
              }`}
            >
              Resources
              <ChevronDown className="h-3.5 w-3.5 transition-transform duration-200 group-hover:rotate-180 group-focus-within:rotate-180" />
            </button>

            <div className="invisible absolute right-0 top-full z-50 w-[280px] translate-y-2 pt-3 opacity-0 transition-all duration-200 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
              <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_20px_60px_rgba(15,23,42,0.13)] dark:border-white/10 dark:bg-[#101f32] dark:shadow-black/30">

                <p className="px-3 pb-2 pt-2 text-[10px] font-bold tracking-[0.18em] text-slate-400">
                  EXPLORE RESOURCES
                </p>

                {resourceLinks.map(({ label, href }) => (
                  <Link
                    key={href}
                    href={href}
                    aria-current={isActive(href) ? "page" : undefined}
                    className={`group/item flex items-center justify-between rounded-xl px-3 py-3 text-[13px] transition-colors ${
                      isActive(href)
                        ? "bg-blue-50 font-semibold text-blue-700 dark:bg-blue-400/10 dark:text-blue-300"
                        : "text-slate-600 hover:bg-blue-50 hover:text-blue-700 dark:text-slate-300 dark:hover:bg-blue-400/[0.08] dark:hover:text-blue-300"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {href === "/download" ? (
                        <Download className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4 text-slate-400" />
                      )}
                      {label}
                    </span>

                    <ArrowRight className="h-3.5 w-3.5 opacity-0 transition-all group-hover/item:translate-x-1 group-hover/item:opacity-100" />
                  </Link>
                ))}

                <div className="mt-2 rounded-xl bg-blue-50 p-3 dark:bg-blue-400/[0.07]">
                  <div className="flex items-center gap-2 text-xs font-semibold text-blue-800 dark:text-blue-300">
                    <ShieldCheck className="h-4 w-4" />
                    HumanSafety Resources
                  </div>
                  <p className="mt-1 text-[11px] leading-5 text-slate-500 dark:text-slate-400">
                    Explore safety guides and trusted connections.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </nav>

        {/* DESKTOP ACTIONS */}
        <div className="hidden shrink-0 items-center gap-2 xl:flex">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className={iconButton}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <Link
            href="/admin-login"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 text-[13px] font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-white/10 dark:text-slate-200 dark:hover:border-blue-400/30 dark:hover:bg-blue-400/10 dark:hover:text-blue-300"
          >
            Login
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>

          <Link href="/download" className={primaryButton}>
            <Download className="h-4 w-4" />
            Download App
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* MOBILE CONTROLS */}
        <div className="flex items-center gap-2 xl:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className={iconButton}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setOpen(value => !value)}
            aria-expanded={open}
            aria-controls="public-mobile-navigation"
            aria-label={open ? "Close navigation" : "Open navigation"}
            className={`${iconButton} ${
              open
                ? "border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-400/40 dark:bg-blue-400/10 dark:text-blue-300"
                : ""
            }`}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* MOBILE NAVIGATION */}
      <div
        id="public-mobile-navigation"
        className={`absolute left-0 right-0 top-full overflow-hidden border-b border-slate-200 bg-white/95 shadow-2xl shadow-slate-900/10 backdrop-blur-2xl transition-all duration-300 dark:border-white/[0.07] dark:bg-[#081525]/[0.98] xl:hidden ${
          open
            ? "visible max-h-[calc(100dvh-74px)] opacity-100"
            : "invisible max-h-0 opacity-0"
        }`}
      >
        <nav
          aria-label="Mobile navigation"
          className="mx-auto max-w-7xl overflow-y-auto px-4 py-5 sm:px-6"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold tracking-[0.2em] text-blue-600 dark:text-blue-400">
                EXPLORE HUMANSAFETY
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Everything you need to stay connected.
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 text-blue-500" />
          </div>

          <div className="grid gap-1 sm:grid-cols-2">
            {allLinks.map(({ label, href }) => (
              <Link
                key={href}
                href={href}
                onClick={closeMenu}
                aria-current={isActive(href) ? "page" : undefined}
                className={`flex min-h-11 items-center justify-between rounded-xl px-3.5 text-[13px] font-medium transition-colors ${
                  isActive(href)
                    ? "bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300"
                    : "text-slate-700 hover:bg-blue-50 hover:text-blue-700 dark:text-slate-300 dark:hover:bg-blue-400/[0.08] dark:hover:text-blue-300"
                }`}
              >
                {label}
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
              </Link>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 dark:border-white/10">
            <Link
              href="/admin-login"
              onClick={closeMenu}
              className="flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 dark:border-white/10 dark:text-slate-200 dark:hover:border-blue-400/30 dark:hover:bg-blue-400/10"
            >
              Login
              <ArrowUpRight className="h-4 w-4" />
            </Link>

            <Link
              href="/download"
              onClick={closeMenu}
              className={primaryButton}
            >
              <Download className="h-4 w-4" />
              Download App
            </Link>
          </div>

          <div className="mt-4 flex items-center justify-center gap-2 pb-1 text-[10px] font-medium tracking-wide text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-blue-500" />
            YOUR SAFETY. YOUR PEOPLE. YOUR CONTROL.
          </div>
        </nav>
      </div>
    </header>
  );
}
