import type { PlaceCategory, OsmPlace } from "@/api/contracts";

export const PLACE_CATEGORIES: PlaceCategory[] = ["hospital", "clinic", "police", "ambulance", "fire-station", "fuel"];
export const RADIUS_OPTIONS_KM = [2, 5, 10, 25] as const;

/** A tel: URL containing only digits and a leading plus, or null when the listing has no usable number. */
export function telUrl(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const cleaned = phone.replace(/[^\d+]/g, "");
  const digits = cleaned.replace(/\D/g, "");
  if (digits.length < 3 || digits.length > 15) return null;
  return `tel:${cleaned.startsWith("+") ? "+" : ""}${digits}`;
}

/** Only OpenStreetMap / https destinations are ever opened from an external listing. */
export function safeExternalUrl(url: string): string | null {
  return /^https:\/\/www\.openstreetmap\.org\//.test(url) ? url : null;
}

export function toggleCategory(selected: PlaceCategory[], value: PlaceCategory): PlaceCategory[] {
  return selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value];
}

/** External listings are never HumanSafety-verified; the UI must always badge them as such. */
export function isExternalUnverified(place: Pick<OsmPlace, "source" | "verified">) {
  return place.source === "openstreetmap" && place.verified === false;
}
