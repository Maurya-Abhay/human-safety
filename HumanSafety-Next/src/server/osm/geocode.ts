import "server-only";

/**
 * Manual location search through OpenStreetMap Nominatim.
 * Usage policy (https://operations.osmfoundation.org/policies/nominatim/): max 1 request/second overall,
 * identifying User-Agent, cache results, no autocomplete-as-you-type. This module enforces a process-wide
 * 1.1 s spacing, caches results for 24 h and only runs on explicit submit.
 */
export type GeocodeHit = { name: string; lat: number; lng: number; type: string | null };

const MIN_INTERVAL_MS = 1100;
const TTL_MS = 24 * 60 * 60_000;
const MAX_ENTRIES = 500;
const cache = new Map<string, { storedAt: number; hits: GeocodeHit[] }>();
let chain: Promise<unknown> = Promise.resolve();
let lastCallAt = 0;

export class GeocodeUnavailableError extends Error {
  constructor() { super("Location search is temporarily unavailable."); this.name = "GeocodeUnavailableError"; }
}

export function resetGeocodeStateForTests() { cache.clear(); chain = Promise.resolve(); lastCallAt = 0; }

export function normalizeQuery(q: string) {
  return q.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}

function endpoint() {
  const configured = process.env.NOMINATIM_ENDPOINT?.trim();
  return configured?.startsWith("https://") ? configured : "https://nominatim.openstreetmap.org/search";
}

export function parseHits(json: unknown): GeocodeHit[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((row) => {
    const item = row as { display_name?: unknown; lat?: unknown; lon?: unknown; type?: unknown };
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (typeof item.display_name !== "string" || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return [];
    return [{ name: item.display_name.slice(0, 200), lat, lng, type: typeof item.type === "string" ? item.type.slice(0, 40) : null }];
  }).slice(0, 5);
}

function parsePhotonHits(json: unknown): GeocodeHit[] {
  if (!json || typeof json !== "object") return [];
  const features = (json as { features?: unknown }).features;
  if (!Array.isArray(features)) return [];
  return features.flatMap((feature) => {
    const item = feature as {
      properties?: { name?: unknown; city?: unknown; state?: unknown; country?: unknown; osm_value?: unknown };
      geometry?: { coordinates?: unknown };
    };
    const coordinates = item.geometry?.coordinates;
    if (!Array.isArray(coordinates) || coordinates.length < 2) return [];
    const lng = Number(coordinates[0]);
    const lat = Number(coordinates[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return [];
    const properties = item.properties ?? {};
    const name = [properties.name, properties.city, properties.state, properties.country]
      .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
      .filter((value, index, values) => values.indexOf(value) === index)
      .join(", ");
    if (!name) return [];
    return [{ name: name.slice(0, 200), lat, lng, type: typeof properties.osm_value === "string" ? properties.osm_value.slice(0, 40) : null }];
  }).slice(0, 5);
}

export async function geocode(query: string, countryCodes?: string): Promise<GeocodeHit[]> {
  const normalized = normalizeQuery(query);
  const key = `${normalized}|${countryCodes ?? ""}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.storedAt < TTL_MS) return hit.hits;

  const run = async () => {
    const wait = lastCallAt + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastCallAt = Date.now();
    const url = new URL(endpoint());
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("q", normalized);
    url.searchParams.set("limit", "5");
    if (countryCodes) url.searchParams.set("countrycodes", countryCodes);
    const headers = { Accept: "application/json", "User-Agent": process.env.OVERPASS_USER_AGENT?.trim() || "HumanSafety/1.0 (public emergency directory; contact via https://humansafety.app)" };
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(8000), cache: "no-store" });
      if (response.ok) {
        const hits = parseHits(await response.json());
        if (hits.length) return hits;
      }
    } catch {
      // Try the fallback geocoder below instead of exposing an upstream outage.
    }

    const fallback = new URL("https://photon.komoot.io/api/");
    fallback.searchParams.set("q", normalized);
    fallback.searchParams.set("limit", "5");
    fallback.searchParams.set("lang", "en");
    const fallbackResponse = await fetch(fallback, { headers: { Accept: "application/json", "User-Agent": headers["User-Agent"] }, signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (!fallbackResponse.ok) throw new GeocodeUnavailableError();
    return parsePhotonHits(await fallbackResponse.json());
  };
  const next = chain.then(run, run);
  chain = next.catch(() => undefined);
  try {
    const hits = await next;
    cache.set(key, { storedAt: Date.now(), hits });
    if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
    return hits;
  } catch (error) {
    throw error instanceof GeocodeUnavailableError ? error : new GeocodeUnavailableError();
  }
}
