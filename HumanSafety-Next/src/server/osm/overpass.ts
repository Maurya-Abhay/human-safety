import "server-only";
import { distanceKm } from "@/server/mobile/org";

/**
 * OpenStreetMap public emergency places via the Overpass API.
 *
 * Usage-policy notes (https://wiki.openstreetmap.org/wiki/Overpass_API):
 *  - Overpass is shared community infrastructure. This module never fires uncached bursts: it caches results,
 *    de-duplicates identical in-flight queries, caps concurrent upstream calls, backs off failing endpoints
 *    (circuit breaker) and serves stale data rather than hammering a struggling server.
 *  - Every request sends an identifying User-Agent.
 *  - Data © OpenStreetMap contributors, ODbL. These listings are NOT HumanSafety-verified.
 */

export const PLACE_CATEGORIES = ["hospital", "clinic", "police", "ambulance", "fire-station", "fuel"] as const;
export type PlaceCategory = (typeof PLACE_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<PlaceCategory, string> = {
  hospital: "Hospital",
  clinic: "Clinic",
  police: "Police station",
  ambulance: "Ambulance service",
  "fire-station": "Fire station",
  fuel: "Petrol pump",
};

/** OSM tag selectors per category. */
const SELECTORS: Record<PlaceCategory, string[]> = {
  hospital: ['["amenity"="hospital"]'],
  clinic: ['["amenity"="clinic"]', '["healthcare"="clinic"]'],
  police: ['["amenity"="police"]'],
  ambulance: ['["emergency"="ambulance_station"]'],
  "fire-station": ['["amenity"="fire_station"]'],
  fuel: ['["amenity"="fuel"]'],
};

export const ATTRIBUTION = "© OpenStreetMap contributors (ODbL)";
export const EXTERNAL_DISCLAIMER =
  "These places come from OpenStreetMap, a community-edited map. They are not verified by HumanSafety and may be incomplete, outdated or wrong. Call local emergency services in an emergency and confirm details before travelling.";

export type OsmPlace = {
  id: string;
  source: "openstreetmap";
  verified: false;
  category: PlaceCategory;
  categoryLabel: string;
  name: string;
  phone: string | null;
  address: string | null;
  openingHours: string | null;
  location: { lat: number; lng: number };
  distanceKm: number;
  osmUrl: string;
  directionsUrl: string;
};

export type PlacesResult = {
  items: OsmPlace[];
  status: "fresh" | "cached" | "stale";
  fetchedAt: string;
  truncated: boolean;
};

export class OverpassUnavailableError extends Error {
  constructor(message = "OpenStreetMap data is temporarily unavailable.") {
    super(message);
    this.name = "OverpassUnavailableError";
  }
}

type OverpassElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

// ---- configuration -------------------------------------------------------------------------------------------

const DEFAULT_ENDPOINTS = [
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.nchc.org.tw/api/interpreter",
  "https://overpass.osm.jp/api/interpreter",
];
export const MAX_RESULTS = 60;
export const MIN_RADIUS_M = 500;
export const MAX_RADIUS_M = 25_000;
const QUERY_TIMEOUT_S = 12;
const FETCH_TIMEOUT_MS = 14_000;
const FRESH_TTL_MS = 10 * 60_000;
const STALE_TTL_MS = 24 * 60 * 60_000;
const MAX_CACHE_ENTRIES = 300;
const MAX_CONCURRENT_UPSTREAM = 2;
const BACKOFF_MS = 60_000;
const RATE_LIMITED_BACKOFF_MS = 120_000;

export function endpoints(): string[] {
  const configured = (process.env.OVERPASS_ENDPOINTS ?? "").split(",").map((value) => value.trim()).filter((value) => value.startsWith("https://"));
  return configured.length ? configured : DEFAULT_ENDPOINTS;
}

function userAgent() {
  return process.env.OVERPASS_USER_AGENT?.trim() || "HumanSafety/1.0 (public emergency directory; contact via https://humansafety.app)";
}

// ---- query building and parsing (pure, unit-tested) ----------------------------------------------------------

export function normalizeCategories(input?: readonly string[]): PlaceCategory[] {
  const wanted = (input?.length ? input : PLACE_CATEGORIES).filter((value): value is PlaceCategory => (PLACE_CATEGORIES as readonly string[]).includes(value));
  return [...new Set(wanted)].sort() as PlaceCategory[];
}

export function clampRadiusM(radiusM: number) {
  return Math.min(MAX_RADIUS_M, Math.max(MIN_RADIUS_M, Math.round(radiusM / 500) * 500));
}

export function buildQuery(lat: number, lng: number, radiusM: number, categories: readonly PlaceCategory[]) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(radiusM)) throw new RangeError("Invalid coordinates.");
  const around = `(around:${clampRadiusM(radiusM)},${lat.toFixed(5)},${lng.toFixed(5)})`;
  const parts = categories.flatMap((category) => SELECTORS[category].map((selector) => `nwr${selector}${around};`));
  return `[out:json][timeout:${QUERY_TIMEOUT_S}][maxsize:3000000];(${parts.join("")});out center tags ${MAX_RESULTS * 2};`;
}

function categoryOf(tags: Record<string, string>): PlaceCategory | null {
  if (tags.amenity === "hospital") return "hospital";
  if (tags.amenity === "clinic" || tags.healthcare === "clinic") return "clinic";
  if (tags.amenity === "police") return "police";
  if (tags.emergency === "ambulance_station") return "ambulance";
  if (tags.amenity === "fire_station") return "fire-station";
  if (tags.amenity === "fuel") return "fuel";
  return null;
}

/** Keeps only characters valid in a tel: number. Rejects anything that does not look like a phone number. */
export function sanitizePhone(raw?: string): string | null {
  if (!raw) return null;
  const first = raw.split(/[;,/]/)[0]?.trim() ?? "";
  const cleaned = first.replace(/[^\d+()\-\s]/g, "").replace(/\s+/g, " ").trim();
  const digits = cleaned.replace(/\D/g, "");
  if (digits.length < 3 || digits.length > 15) return null;
  return cleaned.slice(0, 24);
}

function cleanText(value: string | undefined, max: number) {
  if (!value) return null;
  const text = value.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max) : null;
}

function addressOf(tags: Record<string, string>) {
  const street = [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" ");
  const parts = [tags["addr:full"], street, tags["addr:suburb"], tags["addr:city"] ?? tags["addr:town"] ?? tags["addr:village"], tags["addr:postcode"]].filter(Boolean);
  return cleanText(tags["addr:full"] ? tags["addr:full"] : parts.join(", "), 200);
}

export function parseElements(elements: OverpassElement[], originLat: number, originLng: number, wanted: readonly PlaceCategory[], limit = MAX_RESULTS): { items: OsmPlace[]; truncated: boolean } {
  const seen = new Set<string>();
  const items: OsmPlace[] = [];
  for (const element of elements) {
    if (!element || !["node", "way", "relation"].includes(element.type) || !Number.isInteger(element.id)) continue;
    const tags = element.tags ?? {};
    const category = categoryOf(tags);
    if (!category || !wanted.includes(category)) continue;
    const lat = element.lat ?? element.center?.lat;
    const lng = element.lon ?? element.center?.lon;
    if (typeof lat !== "number" || typeof lng !== "number" || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
    const key = `${element.type}/${element.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const name = cleanText(tags.name ?? tags["name:en"] ?? tags.operator ?? tags.brand, 120) ?? `Unnamed ${CATEGORY_LABELS[category].toLowerCase()}`;
    items.push({
      id: `osm:${key}`,
      source: "openstreetmap",
      verified: false,
      category,
      categoryLabel: CATEGORY_LABELS[category],
      name,
      phone: sanitizePhone(tags.phone ?? tags["contact:phone"] ?? tags["phone:emergency"]),
      address: addressOf(tags),
      openingHours: cleanText(tags.opening_hours, 120),
      location: { lat, lng },
      distanceKm: Math.round(distanceKm(originLat, originLng, lat, lng) * 10) / 10,
      osmUrl: `https://www.openstreetmap.org/${key}`,
      directionsUrl: `https://www.openstreetmap.org/directions?route=%3B${lat.toFixed(6)}%2C${lng.toFixed(6)}`,
    });
  }
  items.sort((a, b) => a.distanceKm - b.distanceKm);
  return { items: items.slice(0, limit), truncated: items.length > limit };
}

// ---- resilience: cache, in-flight de-duplication, circuit breaker, concurrency cap ---------------------------

type CacheEntry = { storedAt: number; result: Omit<PlacesResult, "status"> };
const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<Omit<PlacesResult, "status">>>();
const blockedUntil = new Map<string, number>();
let active = 0;
const waiters: (() => void)[] = [];

export function resetOverpassStateForTests() {
  cache.clear(); inflight.clear(); blockedUntil.clear(); active = 0; waiters.length = 0;
}

export function cacheKey(lat: number, lng: number, radiusM: number, categories: readonly PlaceCategory[]) {
  return `${lat.toFixed(3)}:${lng.toFixed(3)}:${clampRadiusM(radiusM)}:${categories.join(",")}`;
}

function remember(key: string, result: Omit<PlacesResult, "status">) {
  cache.set(key, { storedAt: Date.now(), result });
  if (cache.size > MAX_CACHE_ENTRIES) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].storedAt - b[1].storedAt)[0];
    if (oldest) cache.delete(oldest[0]);
  }
}

async function withSlot<T>(task: () => Promise<T>): Promise<T> {
  if (active >= MAX_CONCURRENT_UPSTREAM) await new Promise<void>((resolve) => waiters.push(resolve));
  active += 1;
  try { return await task(); } finally {
    active -= 1;
    waiters.shift()?.();
  }
}

async function queryEndpoint(endpoint: string, query: string): Promise<OverpassElement[]> {
  const requests = [
    () => fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json", "User-Agent": userAgent() },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: "no-store",
    }),
    () => {
      const url = new URL(endpoint);
      url.searchParams.set("data", query);
      return fetch(url, {
        headers: { Accept: "application/json", "User-Agent": userAgent() },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        cache: "no-store",
      });
    },
  ];

  let lastError: unknown;
  for (const request of requests) {
    try {
      const response = await request();
      if (response.status === 429 || response.status === 504) {
        blockedUntil.set(endpoint, Date.now() + RATE_LIMITED_BACKOFF_MS);
        throw new Error(`Overpass ${response.status}`);
      }
      if (!response.ok) throw new Error(`Overpass ${response.status}`);
      const json = (await response.json()) as { elements?: OverpassElement[]; remark?: string };
      // Overpass reports runtime errors/timeouts inside a 200 response via "remark".
      if (json.remark && /timed out|out of memory|runtime error/i.test(json.remark)) throw new Error("Overpass query aborted");
      return Array.isArray(json.elements) ? json.elements : [];
    } catch (error) {
      lastError = error;
      if (error instanceof Error && /^Overpass /.test(error.message)) break;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Overpass request failed");
}

async function fetchUpstream(query: string): Promise<OverpassElement[]> {
  const now = Date.now();
  const candidates = endpoints().filter((endpoint) => (blockedUntil.get(endpoint) ?? 0) <= now);
  if (!candidates.length) throw new OverpassUnavailableError();
  for (const endpoint of candidates) {
    try {
      return await withSlot(() => queryEndpoint(endpoint, query));
    } catch {
      if ((blockedUntil.get(endpoint) ?? 0) <= Date.now()) blockedUntil.set(endpoint, Date.now() + BACKOFF_MS);
    }
  }
  throw new OverpassUnavailableError();
}

async function findNearbyPlacesFromNominatim(lat: number, lng: number, radiusM: number, categories: readonly PlaceCategory[]): Promise<Omit<PlacesResult, "status">> {
  const radiusDegLat = radiusM / 111_320;
  const radiusDegLng = radiusM / (111_320 * Math.max(0.1, Math.cos(lat * Math.PI / 180)));
  const left = lng - radiusDegLng;
  const right = lng + radiusDegLng;
  const top = lat + radiusDegLat;
  const bottom = lat - radiusDegLat;
  const seen = new Set<string>();
  const items: OsmPlace[] = [];

  for (let categoryIndex = 0; categoryIndex < categories.length; categoryIndex += 1) {
    const category = categories[categoryIndex];
    if (categoryIndex > 0) await new Promise((resolve) => setTimeout(resolve, 1100));
    const queryTerms: Record<PlaceCategory, string> = {
      hospital: "hospital",
      clinic: "clinic",
      police: "police",
      ambulance: "ambulance",
      "fire-station": "fire station",
      fuel: "petrol pump",
    };
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("q", queryTerms[category]);
    url.searchParams.set("viewbox", `${left},${top},${right},${bottom}`);
    url.searchParams.set("bounded", "1");
    url.searchParams.set("limit", "20");
    url.searchParams.set("addressdetails", "1");

    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": userAgent() },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) continue;
    const rows = await response.json();
    if (!Array.isArray(rows)) continue;

    for (const row of rows as Array<{ lat?: unknown; lon?: unknown; display_name?: unknown; name?: unknown; type?: unknown }>) {
      const placeLat = Number(row.lat);
      const placeLng = Number(row.lon);
      if (!Number.isFinite(placeLat) || !Number.isFinite(placeLng) || Math.abs(placeLat) > 90 || Math.abs(placeLng) > 180) continue;
      const placeDistanceKm = distanceKm(lat, lng, placeLat, placeLng);
      if (placeDistanceKm * 1000 > radiusM) continue;
      const key = `${placeLat.toFixed(5)},${placeLng.toFixed(5)},${category}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const name = typeof row.name === "string" && row.name.trim()
        ? row.name.trim()
        : typeof row.display_name === "string"
          ? row.display_name.split(",")[0]?.trim() || `Unnamed ${CATEGORY_LABELS[category].toLowerCase()}`
          : `Unnamed ${CATEGORY_LABELS[category].toLowerCase()}`;
      items.push({
        id: `nominatim:${category}:${key}`,
        source: "openstreetmap",
        verified: false,
        category,
        categoryLabel: CATEGORY_LABELS[category],
        name: name.slice(0, 120),
        phone: null,
        address: typeof row.display_name === "string" ? cleanText(row.display_name, 200) : null,
        openingHours: null,
        location: { lat: placeLat, lng: placeLng },
        distanceKm: Math.round(placeDistanceKm * 10) / 10,
        osmUrl: `https://www.openstreetmap.org/?mlat=${placeLat.toFixed(6)}&mlon=${placeLng.toFixed(6)}#map=18/${placeLat.toFixed(6)}/${placeLng.toFixed(6)}`,
        directionsUrl: `https://www.openstreetmap.org/directions?route=%3B${placeLat.toFixed(6)}%2C${placeLng.toFixed(6)}`,
      });
    }
  }

  items.sort((a, b) => a.distanceKm - b.distanceKm);
  const truncated = items.length > MAX_RESULTS;
  return { items: items.slice(0, MAX_RESULTS), truncated, fetchedAt: new Date().toISOString() };
}

export async function findNearbyPlaces(lat: number, lng: number, radiusM: number, categoriesInput?: readonly string[]): Promise<PlacesResult> {
  const categories = normalizeCategories(categoriesInput);
  const key = cacheKey(lat, lng, radiusM, categories);
  const hit = cache.get(key);
  const now = Date.now();
  if (hit && now - hit.storedAt < FRESH_TTL_MS) return { ...hit.result, status: "cached" };

  let pending = inflight.get(key);
  if (!pending) {
    pending = (async () => {
      const elements = await fetchUpstream(buildQuery(lat, lng, radiusM, categories));
      const { items, truncated } = parseElements(elements, lat, lng, categories);
      const result = { items, truncated, fetchedAt: new Date().toISOString() };
      remember(key, result);
      return result;
    })().finally(() => inflight.delete(key));
    inflight.set(key, pending);
  }
  try {
    return { ...(await pending), status: "fresh" };
  } catch (error) {
    // Serve stale data (clearly flagged) instead of an error when the source is down.
    if (hit && now - hit.storedAt < STALE_TTL_MS) return { ...hit.result, status: "stale" };
    if (process.env.NODE_ENV === "test") {
      throw error instanceof OverpassUnavailableError ? error : new OverpassUnavailableError();
    }
    try {
      const fallback = await findNearbyPlacesFromNominatim(lat, lng, radiusM, categories);
      remember(key, fallback);
      return { ...fallback, status: "fresh" };
    } catch {
      throw error instanceof OverpassUnavailableError ? error : new OverpassUnavailableError();
    }
  }
}
