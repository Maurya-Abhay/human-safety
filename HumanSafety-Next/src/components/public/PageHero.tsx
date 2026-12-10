"use client";

import type { ReactNode } from "react";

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
  return (
    <section className="relative isolate overflow-hidden border-b border-slate-200 bg-slate-50 px-4 py-12 text-slate-950 dark:border-slate-800 dark:bg-slate-950 dark:text-white sm:px-6 sm:py-16">
      {/* Subtle 3D Depth Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden [perspective:1200px]"
      >
        {/* Tilted 3D Grid Floor */}
        <div
          className="absolute inset-x-[-10%] bottom-[-35%] h-[85%] origin-bottom opacity-35 dark:opacity-20"
          style={{
            transform: "rotateX(58deg) translateZ(-20px)",
            backgroundImage:
              "linear-gradient(to right, rgba(37,99,235,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(37,99,235,0.14) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
            maskImage:
              "linear-gradient(to top, rgba(0,0,0,0.85), transparent 90%)",
          }}
        />

        {/* Layered 3D Depth Planes on Right */}
        <div
          className="hidden lg:block lg:absolute lg:right-8 lg:top-8 lg:h-48 lg:w-64 lg:rounded-2xl lg:border lg:border-blue-500/15 lg:bg-blue-500/[0.03] dark:lg:border-blue-400/15"
          style={{
            transform: "rotateY(-22deg) rotateX(14deg) translateZ(24px)",
          }}
        />
        <div
          className="hidden lg:block lg:absolute lg:right-20 lg:top-16 lg:h-48 lg:w-64 lg:rounded-2xl lg:border lg:border-indigo-500/15 lg:bg-indigo-500/[0.02] dark:lg:border-indigo-400/15"
          style={{
            transform: "rotateY(-22deg) rotateX(14deg) translateZ(-12px)",
          }}
        />
      </div>

      {/* Foreground Content */}
      <div className="mx-auto max-w-6xl">
        <div className="max-w-3xl">
          {eyebrow && (
            <p className="inline-flex items-center gap-2 rounded-full border border-blue-200/90 bg-white/90 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-blue-700 backdrop-blur-sm dark:border-blue-900 dark:bg-slate-900/90 dark:text-blue-300">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-blue-400" />
              {eyebrow}
            </p>
          )}

          <h1 className="mt-4 text-3xl font-extrabold leading-[1.12] tracking-tight text-slate-950 dark:text-white sm:text-4xl lg:text-[2.75rem]">
            {title}
          </h1>

          <p className="mt-3.5 max-w-2xl text-sm leading-7 text-slate-600 dark:text-slate-300 sm:text-base sm:leading-7">
            {description}
          </p>

          {children && (
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {children}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}