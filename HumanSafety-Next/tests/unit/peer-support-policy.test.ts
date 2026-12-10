import { describe, expect, it } from "vitest";
import { canRevealPeerPhone, coarseMatchPoint, distanceBand, distanceMeters } from "@/server/mobile/peer-support-policy";

describe("peer-support privacy and matching policy", () => {
  it("rounds stored coordinates and returns only coarse distance bands", () => {
    expect(coarseMatchPoint(37.77493, -122.41942)).toEqual({
      type: "Point",
      coordinates: [-122.42, 37.77],
    });
    expect(distanceBand(4_999)).toBe("under-5-km");
    expect(distanceBand(5_000)).toBe("5-to-15-km");
    expect(distanceBand(15_000)).toBe("15-to-30-km");
    expect(distanceBand(30_000)).toBe("30-km-or-more");
    expect(distanceMeters({ lat: 0, lng: 0 }, { lat: 0, lng: 0 })).toBe(0);
    expect(distanceMeters({ lat: 0, lng: 0 }, { lat: 0, lng: 180 })).toBeCloseTo(Math.PI * 6_371_000, 0);
  });

  it("reveals phone only for an unblocked, unexpired accepted request with both consents", () => {
    const now = new Date("2025-01-01T00:00:00Z");
    const accepted = {
      status: "accepted",
      expiresAt: new Date("2025-01-01T00:01:00Z"),
      blocked: false,
      requesterConsented: true,
      supporterConsented: true,
    };
    expect(canRevealPeerPhone(accepted, now)).toBe(true);
    expect(canRevealPeerPhone({ ...accepted, status: "pending" }, now)).toBe(false);
    expect(canRevealPeerPhone({ ...accepted, expiresAt: now }, now)).toBe(false);
    expect(canRevealPeerPhone({ ...accepted, blocked: true }, now)).toBe(false);
    expect(canRevealPeerPhone({ ...accepted, requesterConsented: false }, now)).toBe(false);
    expect(canRevealPeerPhone({ ...accepted, supporterConsented: false }, now)).toBe(false);
  });
});
