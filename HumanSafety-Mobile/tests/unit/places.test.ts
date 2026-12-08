import { PLACE_CATEGORIES, isExternalUnverified, safeExternalUrl, telUrl, toggleCategory } from "@/features/shared/places";
import { en } from "@/localization/en";

describe("nearby places helpers", () => {
  test("covers the six required public categories, each with a label", () => {
    expect(PLACE_CATEGORIES).toEqual(["hospital", "clinic", "police", "ambulance", "fire-station", "fuel"]);
    for (const c of PLACE_CATEGORIES) expect((en as Record<string, string>)[`places.cat.${c}`]).toBeTruthy();
  });
  test("telUrl keeps only digits and a leading plus", () => {
    expect(telUrl("+91 11 2345 6789")).toBe("tel:+911123456789");
    expect(telUrl("(011) 2345-678")).toBe("tel:0112345678");
    expect(telUrl("javascript:alert(1)")).toBeNull();
    expect(telUrl(null)).toBeNull();
    expect(telUrl("12")).toBeNull();
  });
  test("only openstreetmap.org https links are opened from external listings", () => {
    expect(safeExternalUrl("https://www.openstreetmap.org/directions?route=%3B1%2C2")).not.toBeNull();
    expect(safeExternalUrl("http://www.openstreetmap.org/x")).toBeNull();
    expect(safeExternalUrl("https://evil.example/x")).toBeNull();
  });
  test("toggleCategory adds and removes without mutating", () => {
    const a: ("hospital" | "fuel")[] = ["hospital"];
    expect(toggleCategory(a, "fuel")).toEqual(["hospital", "fuel"]);
    expect(toggleCategory(a, "hospital")).toEqual([]);
    expect(a).toEqual(["hospital"]);
  });
  test("external listings are always flagged unverified", () => {
    expect(isExternalUnverified({ source: "openstreetmap", verified: false })).toBe(true);
  });
});
