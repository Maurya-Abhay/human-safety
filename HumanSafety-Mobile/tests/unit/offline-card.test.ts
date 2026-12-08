jest.mock("@/storage/secure", () => ({ prefs: { get: jest.fn(), set: jest.fn(), remove: jest.fn() } }));
import { buildSmsFallback, compactCard, locationFreshness, syncState } from "@/safety/offline-card";

describe("offline emergency helpers", () => {
  const now = Date.parse("2026-12-06T10:00:00Z");
  test("location freshness warns when the saved position is old", () => {
    expect(locationFreshness("2026-12-06T09:58:00Z", now)).toBe("fresh");
    expect(locationFreshness("2026-12-06T09:40:00Z", now)).toBe("aging");
    expect(locationFreshness("2026-12-06T07:00:00Z", now)).toBe("stale");
    expect(locationFreshness("not-a-date", now)).toBe("stale");
  });
  test("sync state never says sent: it distinguishes online/offline and pending", () => {
    expect(syncState(false, 1)).toBe("offline-pending");
    expect(syncState(true, 1)).toBe("online-pending");
    expect(syncState(false, 0)).toBe("offline-empty");
    expect(syncState(true, 0)).toBe("online-empty");
  });
  test("SMS fallback only builds a composer link with the last-known position and its time", () => {
    const sms = buildSmsFallback("Asha", { lat: 29.15, lng: 75.72, capturedAt: "2026-12-06T09:58:00Z" }, "android");
    expect(sms.url.startsWith("sms:?body=")).toBe(true);
    expect(decodeURIComponent(sms.url)).toContain("29.15000,75.72000");
    expect(sms.body).toContain("2026-12-06T09:58:00Z");
    expect(buildSmsFallback("", null, "ios").url.startsWith("sms:&body=")).toBe(true);
    expect(buildSmsFallback("", null, "ios").body).toContain("not available");
  });
  test("the local card is compact and capped", () => {
    const card = compactCard({ bloodGroup: "O positive extra long", allergies: Array(20).fill("x".repeat(100)), conditions: [], medications: [], shareWithOrganizations: false });
    expect(card.details?.allergies).toHaveLength(6);
    expect(card.details?.allergies[0]).toHaveLength(40);
    expect(card.details?.bloodGroup.length).toBeLessThanOrEqual(8);
    expect(compactCard(null).details).toBeNull();
  });
});
