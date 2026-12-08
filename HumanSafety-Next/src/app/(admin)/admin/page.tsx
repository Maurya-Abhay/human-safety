import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CalendarRange,
  CheckCircle2,
  ShieldAlert,
} from "lucide-react";
import { currentPermissions } from "@/server/admin/page";
import { getDashboard, RANGES, type Series } from "@/server/admin/dashboard";

function BarChart({ series }: { series: Series }) {
  const max = Math.max(...series.points.map((p) => p.value), 1);
  const width = 560;
  const height = 104;
  const gap = 2;
  const barWidth = Math.max(
    (width - gap * (series.points.length - 1)) / series.points.length,
    1
  );

  return (
    <figure className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all duration-200 hover:border-teal-500/45 hover:shadow-md dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-teal-400/40 dark:hover:shadow-teal-950/30">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-teal-500/0 via-teal-500/60 to-teal-500/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100 sm:text-sm">
          <BarChart3 className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
          <span>{series.title}</span>
        </span>
        <span className="rounded-md bg-teal-500/10 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-teal-700 dark:text-teal-300">
          {series.total.toLocaleString()} in range
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${width} ${height + 16}`}
        role="img"
        aria-label={`${series.title}: ${series.total} in the selected range`}
        className="mt-2.5 w-full"
      >
        {series.points.map((point, index) => {
          const barHeight = (point.value / max) * height;
          return (
            <rect
              key={point.label}
              x={index * (barWidth + gap)}
              y={height - barHeight}
              width={barWidth}
              height={Math.max(barHeight, point.value ? 2 : 0)}
              rx="1.5"
              className="fill-teal-600/90 transition-opacity duration-150 group-hover:fill-teal-500 dark:fill-teal-500/90 dark:group-hover:fill-teal-400"
            >
              <title>{`${point.label}: ${point.value}`}</title>
            </rect>
          );
        })}
        <line
          x1="0"
          x2={width}
          y1={height}
          y2={height}
          className="stroke-slate-200 dark:stroke-slate-800"
        />
        <text
          x="0"
          y={height + 13}
          className="fill-slate-500 text-[10px] dark:fill-slate-400"
        >
          {series.points[0]?.label}
        </text>
        <text
          x={width}
          y={height + 13}
          textAnchor="end"
          className="fill-slate-500 text-[10px] dark:fill-slate-400"
        >
          {series.points.at(-1)?.label}
        </text>
      </svg>
    </figure>
  );
}

const attentionToneClass = {
  warn: "border-amber-500/30 bg-amber-500/10 hover:border-amber-500/50 dark:border-amber-400/30 dark:bg-amber-400/10 dark:hover:border-amber-400/50",
  bad: "border-rose-500/30 bg-rose-500/10 hover:border-rose-500/50 dark:border-rose-400/30 dark:bg-rose-400/10 dark:hover:border-rose-400/50",
} as const;

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const requested = Number((await searchParams).days);
  const days = (RANGES as readonly number[]).includes(requested) ? requested : 30;
  const granted = await currentPermissions();
  const { cards, attention, series } = await getDashboard(granted, days);

  const groupedCards = cards.reduce<Map<string, (typeof cards)[number][]>>(
    (groups, card) => {
      const current = groups.get(card.section) ?? [];
      current.push(card);
      groups.set(card.section, current);
      return groups;
    },
    new Map()
  );

  return (
    <div className="space-y-5">
      {/* Compact Header & Range Switcher */}
      <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-4 dark:border-slate-800/80 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Dashboard
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
            Organization operations first, followed by areas assigned to your role.
          </p>
        </div>

        <nav
          aria-label="Date range"
          className="inline-flex items-center gap-1 self-start rounded-xl border border-slate-200/90 bg-white p-1 shadow-2xs dark:border-slate-800/90 dark:bg-slate-900/80 sm:self-auto"
        >
          <span className="hidden items-center px-1.5 text-slate-400 dark:text-slate-500 sm:inline-flex">
            <CalendarRange className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
          </span>
          {RANGES.map((range) => {
            const active = range === days;
            return (
              <Link
                key={range}
                href={`/admin?days=${range}`}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold tabular-nums transition duration-150 ${
                  active
                    ? "bg-teal-600 text-white shadow-2xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                }`}
              >
                {range}d
              </Link>
            );
          })}
        </nav>
      </div>

      {cards.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 text-xs text-slate-600 dark:border-slate-800/90 dark:bg-slate-900/75 dark:text-slate-400 sm:text-sm">
          No dashboard metrics are assigned to your staff account.
        </div>
      ) : (
        <>
          {/* Needs Attention */}
          <section aria-labelledby="attention" className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3
                id="attention"
                className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
              >
                Needs attention
              </h3>
              {attention.length > 0 && (
                <span className="rounded-full border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-amber-700 dark:text-amber-300">
                  {attention.length} items
                </span>
              )}
            </div>

            {attention.length === 0 ? (
              <div className="flex items-center gap-2.5 rounded-xl border border-teal-500/25 bg-teal-500/10 px-3.5 py-3 text-xs font-medium text-teal-800 dark:text-teal-200 sm:text-sm">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                <span>Nothing is waiting on you.</span>
              </div>
            ) : (
              <ul className="grid gap-2.5 md:grid-cols-2">
                {attention.map((item) => {
                  const tone = item.tone ?? "warn";
                  return (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        className={`group flex items-center justify-between gap-3 rounded-xl border p-3.5 text-xs font-semibold text-slate-900 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm dark:text-slate-100 sm:text-sm ${attentionToneClass[tone]}`}
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          <span
                            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                              tone === "bad"
                                ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                                : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            }`}
                          >
                            {tone === "bad" ? (
                              <ShieldAlert className="h-3.5 w-3.5" />
                            ) : (
                              <AlertTriangle className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <span className="inline-flex items-center gap-1 truncate">
                              <span>{item.label}</span>
                              <ArrowUpRight className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                            </span>
                            {item.hint && (
                              <span className="mt-0.5 block text-[11px] font-normal text-slate-600 dark:text-slate-300">
                                {item.hint}
                              </span>
                            )}
                          </div>
                        </div>

                        {item.value > 0 && (
                          <span
                            className={`shrink-0 text-base font-bold tabular-nums sm:text-lg ${
                              tone === "bad"
                                ? "text-rose-700 dark:text-rose-300"
                                : "text-amber-700 dark:text-amber-300"
                            }`}
                          >
                            {item.value.toLocaleString()}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Grouped Metric Cards */}
          <div className="space-y-5">
            {[...groupedCards.entries()].map(([group, items]) => (
              <section key={group} aria-label={group} className="space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    {group}
                  </h3>
                  <span className="text-[11px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
                    {items.length} metrics
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {items.map((card) => (
                    <Link
                      key={card.label}
                      href={card.href}
                      className={`group relative overflow-hidden rounded-xl border bg-white p-3.5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-500/45 hover:shadow-md dark:bg-slate-900/75 dark:hover:border-teal-400/40 dark:hover:shadow-teal-950/30 ${
                        card.tone === "bad"
                          ? "border-rose-500/30 dark:border-rose-400/30"
                          : card.tone === "warn"
                          ? "border-amber-500/30 dark:border-amber-400/30"
                          : "border-slate-200/90 dark:border-slate-800/90"
                      }`}
                    >
                      <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-teal-500/0 via-teal-500/60 to-teal-500/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                          {card.label}
                        </p>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-teal-600 dark:group-hover:text-teal-400" />
                      </div>
                      <p
                        className={`mt-1.5 text-xl font-bold tabular-nums tracking-tight ${
                          card.tone === "bad"
                            ? "text-rose-700 dark:text-rose-400"
                            : card.tone === "warn"
                            ? "text-amber-700 dark:text-amber-400"
                            : "text-slate-900 dark:text-slate-100"
                        }`}
                      >
                        {card.value.toLocaleString()}
                      </p>
                    </Link>
                  ))}
                </div>
              </section>
            ))}
          </div>

          {/* Trend Charts */}
          {series.length > 0 && (
            <section aria-label="Trends" className="grid gap-3.5 lg:grid-cols-2">
              {series.map((item) => (
                <BarChart key={item.title} series={item} />
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}