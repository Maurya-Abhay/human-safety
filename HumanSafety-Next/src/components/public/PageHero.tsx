"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { usePublicTheme } from "@/components/public/theme";

interface PageHeroProps {
  title: string;
  description: string;
  eyebrow?: string;
  children?: ReactNode;
}

export function PageHero({
  title,
  description,
  eyebrow,
  children,
}: PageHeroProps) {
  const theme = usePublicTheme();

  return (
    <section
      className="relative isolate overflow-hidden border-b border-slate-200/80 bg-gradient-to-br from-[#f6fafc] via-white to-sky-50/80 px-4 py-12 dark:border-slate-800/80 dark:from-[#000d39] dark:via-[#000d39] dark:to-[#000d39] sm:px-6 sm:py-16"
    >
      {/* Animated ambient background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden dark:lg:block"
          style={{
            backgroundImage:
              "radial-gradient(ellipse 32rem 24rem at 74% 50%, rgba(0, 27, 105, 0.48) 0%, rgba(0, 18, 68, 0.34) 48%, transparent 82%)",
          }}
        />

        <div className="absolute -left-28 -top-32 h-80 w-80 rounded-full bg-teal-300/20 blur-3xl motion-safe:animate-pulse motion-reduce:animate-none [animation-duration:7s] dark:bg-blue-500/10" />

        <div className="absolute -right-20 top-0 h-72 w-72 rounded-full bg-cyan-300/15 blur-3xl motion-safe:animate-pulse motion-reduce:animate-none [animation-duration:9s] dark:bg-cyan-500/10" />

        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(15,118,110,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,118,110,0.035)_1px,transparent_1px)] bg-[size:36px_36px] dark:opacity-30" />

        <div className="absolute -bottom-40 left-1/3 h-72 w-72 rounded-full bg-teal-300/10 blur-3xl dark:bg-blue-500/10" />
      </div>

      {/* Main content */}
      <div className="relative mx-auto max-w-7xl">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8 xl:grid-cols-[minmax(0,1fr)_540px] xl:gap-10 2xl:grid-cols-[minmax(0,1fr)_600px]">
          {/* Text content */}
          <div className="max-w-3xl">
            {eyebrow && (
              <p className="inline-flex items-center gap-2 rounded-full border border-teal-200/90 bg-white/85 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-teal-800 shadow-xs backdrop-blur-sm dark:border-teal-800/70 dark:bg-slate-900/85 dark:text-teal-300 sm:text-[11px]">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-teal-500 opacity-60 motion-safe:animate-ping motion-reduce:animate-none" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-teal-600 dark:bg-teal-400" />
                </span>

                {eyebrow}
              </p>
            )}

            <h1 className="mt-4 max-w-3xl text-3xl font-bold leading-[1.15] tracking-[-0.035em] text-slate-950 dark:text-white sm:text-4xl lg:text-[2.75rem]">
              {title}
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-600 dark:text-slate-300 sm:text-base sm:leading-7">
              {description}
            </p>

            {children && (
              <div className="mt-6 flex flex-wrap items-center gap-3">
                {children}
              </div>
            )}
          </div>

          {/* Theme-matched feature illustration - desktop */}
          <div className="hidden items-center justify-center lg:flex">
            <div className="relative w-full max-w-[540px] 2xl:max-w-[600px]">
              <Image
                src={
                  theme === "dark"
                    ? "/privacy-shield-features-dark.webp"
                    : "/privacy-shield-features-light.webp"
                }
                alt="HumanSafety features surrounding a central shield: privacy, trusted circle, location, easy control, smart alerts, activity insights, health safety, verified support, family connection, and consent."
                width={1312}
                height={1199}
                sizes="(min-width: 1536px) 600px, (min-width: 1280px) 540px, (min-width: 1024px) 400px, 0px"
                priority
                className="page-hero-art block h-auto w-full object-contain mix-blend-multiply dark:mix-blend-normal"
              />
              <div
                aria-hidden="true"
                className="page-hero-art pointer-events-none absolute inset-0 hidden dark:block"
                style={{
                  backgroundImage:
                    "radial-gradient(ellipse 14rem 10rem at 8% 8%, rgba(0, 70, 200, 0.28), transparent 90%), radial-gradient(ellipse 14rem 10rem at 92% 8%, rgba(0, 70, 200, 0.28), transparent 90%)",
                  mixBlendMode: "screen",
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}