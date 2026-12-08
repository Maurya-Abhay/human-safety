import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

describe("public emergency share security", () => {
  const model = read("src/server/db/models.ts");
  const emergency = read("src/server/mobile/emergency.ts");
  const endpoint = read("src/app/api/v1/public/emergency/[token]/route.ts");
  const page = read("src/app/emergency/[token]/page.tsx");
  const admin = read("src/server/admin/resources.ts");
  const privacy = read("src/server/admin/privacy.ts");
  const preferences = read("src/app/api/v1/sos-preferences/route.ts");
  const countdown = read("../HumanSafety-Mobile/src/app/(user)/sos/countdown.tsx");

  it("uses a 15-second manual countdown default while preserving user settings", () => {
    expect(model).toContain("sosCountdownSeconds: { type: Number, min: 3, max: 30, default: 15 }");
    expect(preferences).toContain("sosCountdownSeconds: 15");
    expect(countdown).toContain("prefs?.sosCountdownSeconds ?? 15");
  });

  it("stores only a hash of a cryptographically random token with an expiry and revocation field", () => {
    expect(emergency).toContain("randomBytes(32)");
    expect(emergency).toContain('createHash("sha256").update(publicToken).digest("hex")');
    expect(emergency).toContain("const share = shareUrl ?");
    expect(emergency).toContain("${share}");
    expect(model).toContain("publicShareTokenHash: { type: String, default: null, select: false }");
    expect(model).toContain("publicShareExpiresAt");
    expect(model).toContain("publicShareRevokedAt");
    expect(model).toContain('emergencySchema.index({ publicShareTokenHash: 1 }, { sparse: true, unique: true })');
  });

  it("limits public reads and disables caching, referrers and indexing", () => {
    expect(endpoint).toContain("enforceRateLimit");
    expect(endpoint).toContain('"Cache-Control", "private, no-store, max-age=0"');
    expect(endpoint).toContain('"Referrer-Policy", "no-referrer"');
    expect(endpoint).toContain('"X-Robots-Tag", "noindex, nofollow, noarchive"');
    expect(page).toContain("index: false");
  });

  it("does not expose phone numbers, contact details or free-text emergency notes", () => {
    expect(endpoint).not.toMatch(/\.select\([^\n]*(phone|note|contact)/i);
    expect(endpoint).not.toContain("trustedContact");
    expect(endpoint).toContain('select("displayName")');
  });

  it("revokes share links on user and admin closure and on privacy deletion", () => {
    expect(emergency).toContain('publicShareRevokedAt: new Date()');
    expect(admin).toContain('publicShareRevokedAt: new Date()');
    expect(privacy).toContain('publicShareTokenHash: ""');
  });
});
