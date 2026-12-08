import { describe, expect, it } from "vitest";
import { evaluateGeofence, geofenceRecipients } from "@/server/mobile/geofence";

const home = { lat: 28.6, lng: 77.2, radiusMeters: 200 };
const near = { lat: 28.6005, lng: 77.2 };   // ~55 m
const far = { lat: 28.605, lng: 77.2 };     // ~556 m
const edge = { lat: 28.6019, lng: 77.2 };   // ~211 m: outside 200 but inside the 230 m hysteresis band

describe("geofence", () => {
  it("records the first observation silently (no false arrival)", () => {
    expect(evaluateGeofence({ ...home }, near)).toMatchObject({ inside: true, transition: null });
    expect(evaluateGeofence({ ...home }, far)).toMatchObject({ inside: false, transition: null });
  });
  it("reports arrival and leaving exactly on a change", () => {
    expect(evaluateGeofence({ ...home, insideState: false }, near).transition).toBe("arrived");
    expect(evaluateGeofence({ ...home, insideState: true }, far).transition).toBe("left");
    expect(evaluateGeofence({ ...home, insideState: true }, near).transition).toBeNull();
    expect(evaluateGeofence({ ...home, insideState: false }, far).transition).toBeNull();
  });
  it("uses hysteresis so GPS jitter at the edge does not flap", () => {
    expect(evaluateGeofence({ ...home, insideState: true }, edge)).toMatchObject({ inside: true, transition: null });
  });
  it("ignores readings less accurate than the place radius", () => {
    expect(evaluateGeofence({ ...home, insideState: false }, { ...near, accuracy: 900 })).toMatchObject({ transition: null, ignored: "low-accuracy" });
  });
  it("notifies only people who got the place AND can currently see the owner's location", () => {
    expect(geofenceRecipients(["a", "b", "owner"], ["b", "c", "owner"], "owner")).toEqual(["b"]);
  });
});
