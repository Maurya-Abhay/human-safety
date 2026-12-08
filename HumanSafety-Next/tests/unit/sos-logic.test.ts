import { describe, expect, it } from "vitest";
import { pickNearestAllowed } from "@/server/mobile/org-dispatch";
import { FREE_ENTITLEMENTS, VIP_ENTITLEMENTS, entitlementsFor } from "@/server/entitlements";

const here = { lat: 28.99, lng: 77.02 }; // Sonipat
const org = (id: string, orgType: string, dLat: number, extra: Record<string, unknown> = {}) => ({ id, name: id, orgType, lat: here.lat + dLat, lng: here.lng, ...extra });

describe("automatic SOS: which allowed organizations are picked", () => {
  it("takes the nearest organization of each type, nearest overall first", () => {
    const picked = pickNearestAllowed(here, [org("h-far", "hospital", 0.1), org("h-near", "hospital", 0.02), org("amb", "ambulance", 0.01), org("pol", "police", 0.05)], 25, 5);
    expect(picked.map((p) => p.id)).toEqual(["amb", "h-near", "pol"]);
  });
  it("skips organizations outside the person's radius or their own service radius", () => {
    const picked = pickNearestAllowed(here, [org("out", "hospital", 0.5), org("small-radius", "police", 0.1, { serviceRadiusKm: 2 }), org("ok", "ambulance", 0.05)], 25, 5);
    expect(picked.map((p) => p.id)).toEqual(["ok"]);
  });
  it("skips organizations that report unavailable", () => {
    expect(pickNearestAllowed(here, [org("n", "hospital", 0.01, { availability: "unavailable" }), org("l", "hospital", 0.03, { availability: "limited" })], 25, 5).map((p) => p.id)).toEqual(["l"]);
  });
  it("never returns more than the plan allows", () => {
    const all = [org("a", "hospital", 0.01), org("b", "ambulance", 0.02), org("c", "police", 0.03)];
    expect(pickNearestAllowed(here, all, 25, 2)).toHaveLength(2);
    expect(pickNearestAllowed(here, all, 25, 0)).toHaveLength(0);
  });
  it("returns nothing when nothing was allowed", () => expect(pickNearestAllowed(here, [], 25, 5)).toEqual([]));
});

describe("entitlements", () => {
  it("free is the default and VIP raises every capacity limit", () => {
    expect(entitlementsFor({})).toBe(FREE_ENTITLEMENTS);
    expect(entitlementsFor({ vipActive: true })).toBe(VIP_ENTITLEMENTS);
    for (const key of ["maxTrustedContacts", "maxActiveLocationShares", "maxLocationShareHours", "maxOwnedFamilies", "aiMessagesPerDay", "maxAutoShareOrganizations", "maxOrganizationsPerSos", "dataExportsPerDay"] as const) {
      expect(VIP_ENTITLEMENTS[key]).toBeGreaterThan(FREE_ENTITLEMENTS[key]);
    }
  });
  it("keeps today's free limits unchanged", () => {
    expect(FREE_ENTITLEMENTS).toMatchObject({ maxTrustedContacts: 10, maxActiveLocationShares: 5, maxLocationShareHours: 24, maxOwnedFamilies: 5, aiMessagesPerDay: 100 });
  });
  it("gates only convenience, never essential safety", () => {
    expect(Object.keys(FREE_ENTITLEMENTS).some((k) => /sos|crash|fall|hardware|alert/i.test(k) && k !== "customSosMessage" && k !== "maxOrganizationsPerSos" )).toBe(false);
  });
});
