
import type { Metadata } from "next";
import { EmergencyDirectory } from "@/components/public/EmergencyDirectory";
import { NearbyPlaces } from "@/components/public/NearbyPlaces";
import { Bullets, EmergencyStrip, Section } from "@/components/public/ui";

export const metadata: Metadata = {
  title: "Emergency Support Directory",
  description:
    "Find verified hospitals, ambulance services, police and help desks, plus nearby places from OpenStreetMap.",
};

const CATEGORIES = [
  "hospital",
  "clinic",
  "police",
  "ambulance",
  "fire-station",
  "fuel",
] as const;

const QUICK_LINKS: [string, string][] = [
  ["Hospitals", "hospital"],
  ["Clinics", "clinic"],
  ["Police", "police"],
  ["Ambulance", "ambulance"],
  ["Fire stations", "fire-station"],
  ["Petrol pumps", "fuel"],
];

export default async function EmergencyDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ types?: string | string[] }>;
}) {
  const raw = (await searchParams).types;

  const requested = (Array.isArray(raw) ? raw.join(",") : raw ?? "")
    .split(",")
    .map((value) => value.trim());

  const initialTypes = CATEGORIES.filter((category) =>
    requested.includes(category)
  );

  return (
    <main className="min-h-screen bg-[#f4f7fb] text-slate-900 dark:bg-[#12161f] dark:text-slate-100">
      {/* Emergency notice */}
      <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
        <EmergencyStrip />
      </div>

      {/* Directory information */}
      <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
        <Section
          id="about-listings"
          title="Know your sources"
          intro="Understand the difference between verified organizations and nearby map results."
          subtle
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <article className="rounded-xl border border-blue-200 bg-white p-4 dark:border-blue-900/60 dark:bg-[#191f2c]">
              <div className="mb-3 flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
                  <span className="text-lg">✓</span>
                </span>
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  Verified organizations
                </h3>
              </div>
              <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
                Hospitals, clinics, ambulance services, police and support
                organizations reviewed by HumanSafety staff.
              </p>
            </article>

            <article className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-[#191f2c]">
              <div className="mb-3 flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <span className="text-lg">⌖</span>
                </span>
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  Nearby places
                </h3>
              </div>
              <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
                Places discovered through OpenStreetMap. These listings are
                community-maintained and are not verified by HumanSafety.
              </p>
            </article>
          </div>
        </Section>
      </div>

      {/* Verified directory */}
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
        <div className="mb-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
            HumanSafety network
          </p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-2xl">
            Verified emergency organizations
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">
            Browse reviewed organizations and find their contact details
            and available services.
          </p>
        </div>

        <EmergencyDirectory />
      </div>

      {/* Nearby category navigation */}
      <section
        aria-labelledby="nearby-places-title"
        className="mx-auto max-w-6xl px-4 pt-8 sm:px-6"
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#191f2c] sm:p-5">
          <div className="mb-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              Explore nearby
            </p>
            <h2
              id="nearby-places-title"
              className="mt-1 text-xl font-bold text-slate-950 dark:text-white"
            >
              Find essential services
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Choose a category to discover nearby places.
            </p>
          </div>

          <nav
            aria-label="Nearby service categories"
            className="flex flex-wrap gap-2"
          >
            {QUICK_LINKS.map(([label, type]) => {
              const active = initialTypes.includes(
                type as (typeof CATEGORIES)[number]
              );

              return (
                <a
                  key={type}
                  href={`/emergency-directory?types=${type}#nearby-places-title`}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "border-blue-700 bg-blue-700 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-700 dark:bg-[#151a24] dark:text-slate-300 dark:hover:border-blue-700 dark:hover:bg-blue-950/30 dark:hover:text-blue-300"
                  }`}
                >
                  {label}
                </a>
              );
            })}
          </nav>
        </div>
      </section>

      {/* Nearby places results */}
      <div className="mx-auto max-w-6xl px-4 py-6 pb-12 sm:px-6">
        <NearbyPlaces
          key={initialTypes.join(",")}
          initialTypes={[...initialTypes]}
        />

        {/* Important information */}
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50/80 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
          <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-300">
            Important safety information
          </h3>
          <div className="mt-2 text-sm leading-6 text-amber-900/80 dark:text-amber-200/80">
            <Bullets
              items={[
                "Allow browser location access only when you want to search nearby.",
                "Nearby map results may be incomplete or outdated.",
                "Call the organization before travelling whenever possible.",
                "Report incorrect directory listings so they can be reviewed.",
                "HumanSafety is not an emergency dispatch service. Call 112 in an emergency.",
              ]}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
