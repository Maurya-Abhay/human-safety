import type { Metadata } from "next";
import { EmergencyDirectory } from "@/components/public/EmergencyDirectory";
import { NearbyPlaces } from "@/components/public/NearbyPlaces";
import { PageHero } from "@/components/public/PageHero";

export const metadata: Metadata = {
  title: "Emergency Support Directory",
  description: "Browse HumanSafety admin-verified listings, and find nearby hospitals, clinics, police, ambulance, fire stations and petrol pumps from OpenStreetMap. Listings do not guarantee availability or emergency response.",
};

const CATEGORIES = ["hospital", "clinic", "police", "ambulance", "fire-station", "fuel"] as const;
const QUICK_LINKS: [string, string][] = [["Nearby hospitals", "hospital"], ["Nearby clinics", "clinic"], ["Police stations", "police"], ["Ambulance services", "ambulance"], ["Fire stations", "fire-station"], ["Petrol pumps", "fuel"]];

export default async function EmergencyDirectoryPage({ searchParams }: { searchParams: Promise<{ types?: string | string[] }> }) {
  const raw = (await searchParams).types;
  const requested = (Array.isArray(raw) ? raw.join(",") : raw ?? "").split(",").map((value) => value.trim());
  const initialTypes = CATEGORIES.filter((category) => requested.includes(category));
  return (
    <div className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PageHero
        eyebrow="Admin-verified listings"
        title="Emergency support directory"
        description="Browse verified organization contact details and services. Listings are not emergency dispatch and availability may change."
      />
      <EmergencyDirectory />
      <nav aria-label="Quick links to nearby places" className="mx-auto flex max-w-6xl flex-wrap gap-2 px-4 pt-6 sm:px-6">
        {QUICK_LINKS.map(([label, type]) => <a key={type} href={`/emergency-directory?types=${type}#nearby-places-title`} className="rounded-full border border-slate-300 px-3 py-1.5 text-sm font-medium text-teal-800 hover:bg-slate-50 dark:border-slate-700 dark:text-teal-300 dark:hover:bg-slate-900">{label}</a>)}
      </nav>
      <NearbyPlaces key={initialTypes.join(",")} initialTypes={[...initialTypes]} />
    </div>
  );
}
