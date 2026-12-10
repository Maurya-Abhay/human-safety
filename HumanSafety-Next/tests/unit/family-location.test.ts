import { describe, expect, it } from "vitest";
import { approximateFamilyCoordinates, isFamilyLocationTimestampValid } from "@/server/mobile/family-location-geometry";

describe("family location privacy helpers", () => {
  it("approximate precision rounds coordinates before storage", () => {
    expect(approximateFamilyCoordinates(37.774912, -122.419416)).toEqual({ lat: 37.775, lng: -122.419 });
  });

  it("location timestamps reject stale or implausibly future points", () => {
    const now = Date.parse("2026-03-01T12:00:00.000Z");
    expect(isFamilyLocationTimestampValid(new Date(now), now)).toBe(true);
    expect(isFamilyLocationTimestampValid(new Date(now - 5 * 60_000 - 1), now)).toBe(false);
    expect(isFamilyLocationTimestampValid(new Date(now + 5 * 60_000 + 1), now)).toBe(false);
  });
});
