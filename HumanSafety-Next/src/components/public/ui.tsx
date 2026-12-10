
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Check, Plus } from "lucide-react";
import { PageHero } from "@/components/public/PageHero";
import { SITE } from "@/components/public/site-info";

export const linkClass =
  "font-semibold text-blue-700 underline underline-offset-4 decoration-blue-300 transition-colors hover:text-blue-900 dark:text-blue-400 dark:decoration-blue-800 dark:hover:text-blue-300";

export const buttonPrimary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500";

export const buttonSecondary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:border-blue-300 hover:bg-blue-50/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-blue-800 dark:hover:bg-slate-800";

const card =
  "rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70";

export type Action = {
  label: string;
  href: string;
};

/* ─── Standard Page ─── */

export function Page({
  eyebrow,
  title,
  description,
  actions,
  children,
  notice = true,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: { primary?: Action; secondary?: Action };
  children: ReactNode;
  notice?: boolean;
}) {
  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PageHero eyebrow={eyebrow} title={title} description={description}>
        {actions?.primary && (
          <Link href={actions.primary.href} className={buttonPrimary}>
            {actions.primary.label}
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}

        {actions?.secondary && (
          <Link href={actions.secondary.href} className={buttonSecondary}>
            {actions.secondary.label}
          </Link>
        )}
      </PageHero>

      {notice && <EmergencyStrip />}
      {children}
    </div>
  );
}

/* ─── Emergency Notice ─── */

export function EmergencyStrip() {
  return (
    <div
      role="note"
      className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100"
    >
      HumanSafety does not replace emergency services. In danger, call{" "}
      <a
        href={`tel:${SITE.emergencyNumber}`}
        className="font-bold underline underline-offset-4"
      >
        {SITE.emergencyNumber}
      </a>{" "}
      first.
    </div>
  );
}

/* ─── Content Section ─── */

export function Section({
  id,
  title,
  intro,
  children,
  narrow,
  subtle,
}: {
  id: string;
  title?: string;
  intro?: ReactNode;
  children?: ReactNode;
  narrow?: boolean;
  subtle?: boolean;
}) {
  return (
    <section
      id={id}
      aria-labelledby={title ? `${id}-title` : undefined}
      className={
        subtle
          ? "border-y border-slate-100 bg-slate-50/80 dark:border-slate-800/70 dark:bg-slate-900/35"
          : ""
      }
    >
      <div
        className={`mx-auto px-4 py-12 sm:px-6 sm:py-16 ${
          narrow ? "max-w-3xl" : "max-w-6xl"
        }`}
      >
        {title && (
          <h2
            id={`${id}-title`}
            className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl"
          >
            {title}
          </h2>
        )}

        {intro && (
          <div className="mt-3 max-w-3xl text-base leading-7 text-slate-600 dark:text-slate-400">
            {intro}
          </div>
        )}

        {children && (
          <div className={title || intro ? "mt-8" : ""}>
            {children}
          </div>
        )}
      </div>
    </section>
  );
}

/* ─── Feature Cards ─── */

export function Cards({
  items,
  cols = 3,
}: {
  items: ReadonlyArray<{
    title: string;
    text: ReactNode;
    href?: string;
  }>;
  cols?: 2 | 3 | 4;
}) {
  const grid =
    cols === 4
      ? "sm:grid-cols-2 lg:grid-cols-4"
      : cols === 2
        ? "sm:grid-cols-2"
        : "sm:grid-cols-2 lg:grid-cols-3";

  return (
    <ul className={`grid gap-4 ${grid}`}>
      {items.map((item) => (
        <li
          key={item.title}
          className={`${card} transition-colors hover:border-blue-200 dark:hover:border-blue-900`}
        >
          <h3 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
            {item.title}
          </h3>

          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
            {item.text}
          </p>

          {item.href && (
            <Link
              href={item.href}
              className={`${linkClass} mt-4 inline-flex items-center gap-1.5 text-sm`}
            >
              Learn more
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

/* ─── Process Steps ─── */

export function Steps({
  items,
}: {
  items: ReadonlyArray<{
    title: string;
    text: ReactNode;
  }>;
}) {
  return (
    <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item, index) => (
        <li key={item.title} className={card}>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-sm font-bold text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/60 dark:text-blue-300">
            {String(index + 1).padStart(2, "0")}
          </span>

          <h3 className="mt-5 text-base font-bold text-slate-900 dark:text-white">
            {item.title}
          </h3>

          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
            {item.text}
          </p>
        </li>
      ))}
    </ol>
  );
}

/* ─── Information Callout ─── */

export function Callout({
  title,
  children,
  tone = "info",
}: {
  title: string;
  children: ReactNode;
  tone?: "info" | "emergency";
}) {
  const style =
    tone === "emergency"
      ? "border-red-200 bg-red-50/80 text-red-950 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-100"
      : "border-blue-200 bg-blue-50/70 text-blue-950 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-100";

  return (
    <aside className={`rounded-2xl border p-5 sm:p-6 ${style}`}>
      <h3 className="text-base font-bold">{title}</h3>
      <div className="mt-3 space-y-3 text-sm leading-6">{children}</div>
    </aside>
  );
}

/* ─── Bullet List ─── */

export function Bullets({
  items,
}: {
  items: ReadonlyArray<ReactNode>;
}) {
  return (
    <ul className="space-y-3">
      {items.map((item, index) => (
        <li key={index} className="flex items-start gap-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
            <Check className="h-3 w-3" />
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

/* ─── FAQ Accordion ─── */

export function Faq({
  items,
}: {
  items: ReadonlyArray<{
    q: string;
    a: ReactNode;
  }>;
}) {
  return (
    <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/50">
      {items.map((item) => (
        <details key={item.q} className="group p-5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-900 marker:content-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-slate-100 sm:text-base">
            {item.q}

            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition-colors group-open:bg-blue-50 group-open:text-blue-700 dark:bg-slate-800 dark:text-slate-400 dark:group-open:bg-blue-950 dark:group-open:text-blue-300">
              <Plus className="h-4 w-4 transition-transform group-open:rotate-45" />
            </span>
          </summary>

          <div className="mt-4 max-w-3xl text-sm leading-7 text-slate-600 dark:text-slate-400">
            {item.a}
          </div>
        </details>
      ))}
    </div>
  );
}

/* ─── Comparison Table ─── */

export function Compare({
  head,
  rows,
}: {
  head: readonly [string, string, string];
  rows: ReadonlyArray<readonly [string, string, string]>;
}) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
      <table className="w-full min-w-[28rem] text-left text-sm">
        <thead className="bg-slate-50 dark:bg-slate-900">
          <tr>
            {head.map((cell) => (
              <th
                key={cell}
                scope="col"
                className="px-4 py-4 font-semibold text-slate-900 dark:text-white"
              >
                {cell}
              </th>
            ))}
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map(([a, b, c]) => (
            <tr
              key={a}
              className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
            >
              <th scope="row" className="px-4 py-4 font-semibold">
                {a}
              </th>
              <td className="px-4 py-4 text-slate-600 dark:text-slate-400">
                {b}
              </td>
              <td className="px-4 py-4 text-slate-600 dark:text-slate-400">
                {c}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ─── Call To Action ─── */

export function CtaBand({
  title,
  text,
  primary,
  secondary,
}: {
  title: string;
  text: string;
  primary: Action;
  secondary?: Action;
}) {
  return (
    <section className="border-t border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40">
      <div className="mx-auto max-w-5xl px-4 py-14 text-center sm:px-6 sm:py-20">
        <h2 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
          {title}
        </h2>

        <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-slate-600 dark:text-slate-400">
          {text}
        </p>

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href={primary.href} className={buttonPrimary}>
            {primary.label}
            <ArrowRight className="h-4 w-4" />
          </Link>

          {secondary && (
            <Link href={secondary.href} className={buttonSecondary}>
              {secondary.label}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

/* ─── Legal Draft Notice ─── */

export function DraftNotice() {
  if (SITE.legalReviewed) return null;

  return (
    <div
      role="note"
      className="mx-auto mt-6 max-w-3xl rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100"
    >
      This document is pending legal review and may change before it takes effect.
    </div>
  );
}

/* ─── Legal Content ─── */

export function LegalSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-xl font-bold tracking-tight">
        {title}
      </h2>

      <div className="mt-3 space-y-3 text-sm leading-7 text-slate-600 dark:text-slate-400">
        {children}
      </div>
    </section>
  );
}

/* ─── Contact Information ─── */

export function ContactLines({
  privacy,
}: {
  privacy?: boolean;
}) {
  const email = privacy
    ? SITE.privacyEmail || SITE.supportEmail
    : SITE.supportEmail;

  return (
    <ul className="space-y-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
      {SITE.legalName && <li>{SITE.legalName}</li>}
      {SITE.address && <li>{SITE.address}</li>}

      {email && (
        <li>
          Email:{" "}
          <a href={`mailto:${email}`} className={linkClass}>
            {email}
          </a>
        </li>
      )}

      <li>
        Or use the{" "}
        <Link href="/contact" className={linkClass}>
          contact form
        </Link>.
      </li>

      {SITE.grievanceName && SITE.grievanceEmail && (
        <li>
          Grievance Officer: {SITE.grievanceName},{" "}
          <a href={`mailto:${SITE.grievanceEmail}`} className={linkClass}>
            {SITE.grievanceEmail}
          </a>
        </li>
      )}
    </ul>
  );
}
