import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildQuery, cacheKey, clampRadiusM, findNearbyPlaces, normalizeCategories, parseElements, resetOverpassStateForTests, sanitizePhone, OverpassUnavailableError,
} from "@/server/osm/overpass";
import { geocode, normalizeQuery, parseHits, resetGeocodeStateForTests } from "@/server/osm/geocode";

const hospital = { type: "node", id: 1, lat: 28.01, lon: 77.01, tags: { amenity: "hospital", name: "City Hospital", phone: "+91 11 2345 6789; +91 99999 00000", "addr:street": "Main Rd", "addr:city": "Hisar" } };
const fuelWay = { type: "way", id: 2, center: { lat: 28.02, lon: 77.02 }, tags: { amenity: "fuel", brand: "Indian Oil" } };
const junk = { type: "node", id: 3, lat: 28, lon: 77, tags: { amenity: "bench" } };

function mockFetchOk(elements: unknown[]) {
  return vi.fn(async () => new Response(JSON.stringify({ elements }), { status: 200 }));
}

beforeEach(() => { resetOverpassStateForTests(); resetGeocodeStateForTests(); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); delete process.env.OVERPASS_ENDPOINTS; });

describe("overpass query building", () => {
  it("covers all six required categories", () => {
    const q = buildQuery(28.1, 77.1, 5000, normalizeCategories());
    for (const tag of ['"hospital"', '"clinic"', '"police"', '"ambulance_station"', '"fire_station"', '"fuel"']) expect(q).toContain(tag);
    expect(q).toContain("around:5000,28.10000,77.10000");
    expect(q).toContain("out center tags");
  });
  it("clamps radius and drops unknown categories", () => {
    expect(clampRadiusM(10)).toBe(500);
    expect(clampRadiusM(10_000_000)).toBe(25_000);
    expect(normalizeCategories(["fuel", "bogus", "fuel"])).toEqual(["fuel"]);
  });
  it("rejects non-finite input so nothing can be injected into the query", () => {
    expect(() => buildQuery(Number.NaN, 1, 1000, ["fuel"])).toThrow();
  });
});

describe("overpass parsing", () => {
  it("maps nodes and ways, sorts by distance, never marks results verified", () => {
    const { items } = parseElements([fuelWay, hospital, junk] as never, 28.0, 77.0, normalizeCategories());
    expect(items.map((i) => i.id)).toEqual(["osm:node/1", "osm:way/2"]);
    expect(items.every((i) => i.verified === false && i.source === "openstreetmap")).toBe(true);
    expect(items[0].phone).toBe("+91 11 2345 6789");
    expect(items[1].name).toBe("Indian Oil");
    expect(items[0].address).toContain("Main Rd");
    expect(items[0].osmUrl).toBe("https://www.openstreetmap.org/node/1");
  });
  it("sanitises phones and text, and skips invalid coordinates", () => {
    expect(sanitizePhone("javascript:alert(1)")).toBeNull();
    expect(sanitizePhone("112")).toBe("112");
    const evil = { type: "node", id: 9, lat: 28, lon: 77, tags: { amenity: "police", name: "<script>x</script>" } };
    const bad = { type: "node", id: 10, lat: 999, lon: 77, tags: { amenity: "police" } };
    const { items } = parseElements([evil, bad] as never, 28, 77, ["police"]);
    expect(items).toHaveLength(1);
    expect(items[0].name).not.toMatch(/[<>]/);
  });
  it("de-duplicates and respects the requested categories", () => {
    const { items } = parseElements([hospital, hospital, fuelWay] as never, 28, 77, ["hospital"]);
    expect(items).toHaveLength(1);
  });
});

describe("overpass resilience", () => {
  it("caches identical queries and calls upstream once", async () => {
    const fetchMock = mockFetchOk([hospital]);
    vi.stubGlobal("fetch", fetchMock);
    const first = await findNearbyPlaces(28.0, 77.0, 5000, ["hospital"]);
    const second = await findNearbyPlaces(28.0001, 77.0001, 5000, ["hospital"]);
    expect(first.status).toBe("fresh");
    expect(second.status).toBe("cached");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("de-duplicates concurrent identical requests", async () => {
    const fetchMock = mockFetchOk([hospital]);
    vi.stubGlobal("fetch", fetchMock);
    await Promise.all([findNearbyPlaces(28, 77, 5000, ["hospital"]), findNearbyPlaces(28, 77, 5000, ["hospital"]), findNearbyPlaces(28, 77, 5000, ["hospital"])]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("falls back to a second endpoint when the first fails", async () => {
    process.env.OVERPASS_ENDPOINTS = "https://a.example.test/api,https://b.example.test/api";
    const fetchMock = vi.fn(async (url: unknown) => String(url).includes("a.example") ? new Response("", { status: 500 }) : new Response(JSON.stringify({ elements: [hospital] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await findNearbyPlaces(28, 77, 5000, ["hospital"]);
    expect(result.items).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("backs off a failing endpoint instead of retrying it immediately, then reports unavailable", async () => {
    process.env.OVERPASS_ENDPOINTS = "https://a.example.test/api";
    const fetchMock = vi.fn(async () => new Response("", { status: 429 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(findNearbyPlaces(10, 10, 5000, ["fuel"])).rejects.toBeInstanceOf(OverpassUnavailableError);
    await expect(findNearbyPlaces(11, 11, 5000, ["fuel"])).rejects.toBeInstanceOf(OverpassUnavailableError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("treats a 200 response with a timeout remark as a failure", async () => {
    process.env.OVERPASS_ENDPOINTS = "https://a.example.test/api";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ elements: [], remark: "runtime error: Query timed out" }), { status: 200 })));
    await expect(findNearbyPlaces(1, 1, 5000, ["police"])).rejects.toBeInstanceOf(OverpassUnavailableError);
  });
  it("serves stale data, clearly flagged, when the source later fails", async () => {
    process.env.OVERPASS_ENDPOINTS = "https://a.example.test/api";
    vi.stubGlobal("fetch", mockFetchOk([hospital]));
    await findNearbyPlaces(28, 77, 5000, ["hospital"]);
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 30 * 60_000);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    const result = await findNearbyPlaces(28, 77, 5000, ["hospital"]);
    vi.useRealTimers();
    expect(result.status).toBe("stale");
    expect(result.items).toHaveLength(1);
  });
  it("sends an identifying User-Agent and POSTs to https only", async () => {
    const fetchMock = mockFetchOk([]);
    vi.stubGlobal("fetch", fetchMock);
    await findNearbyPlaces(5, 5, 1000, ["clinic"]);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url.startsWith("https://")).toBe(true);
    expect((init.headers as Record<string, string>)["User-Agent"]).toContain("HumanSafety");
  });
  it("buckets the cache key so tiny GPS jitter does not cause new upstream calls", () => {
    expect(cacheKey(28.0001, 77.0001, 5100, ["fuel"])).toBe(cacheKey(28.0004, 77.0004, 5000, ["fuel"]));
  });
});

describe("nominatim geocoding", () => {
  it("parses only valid hits and normalises queries", () => {
    expect(normalizeQuery("  Hisar,\n Haryana ")).toBe("hisar, haryana");
    expect(parseHits([{ display_name: "Hisar", lat: "29.15", lon: "75.72", type: "city" }, { display_name: "bad", lat: "x", lon: "1" }])).toEqual([{ name: "Hisar", lat: 29.15, lng: 75.72, type: "city" }]);
  });
  it("caches repeated searches", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify([{ display_name: "Hisar", lat: "29.15", lon: "75.72", type: "city" }]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const a = await geocode("Hisar");
    const b = await geocode("  hisar ");
    expect(a).toEqual(b);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
