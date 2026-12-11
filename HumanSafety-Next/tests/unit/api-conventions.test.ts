import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const API_ROOT = path.resolve(__dirname, "../../src/app/api/v1");

function routeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? routeFiles(full) : name === "route.ts" ? [full] : [];
  });
}

const files = routeFiles(API_ROOT).map((file) => ({ file, rel: path.relative(API_ROOT, file).replace(/\\/g, "/").replace(/\/route\.ts$/, ""), source: readFileSync(file, "utf8") }));

const ALLOWED_EXPORTS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS", "dynamic", "revalidate", "runtime", "maxDuration", "preferredRegion", "fetchCache", "dynamicParams"]);

// Endpoints that are intentionally reachable without a user or staff session.
const PUBLIC_PREFIXES = ["public/", "health/", "auth/admin/", "auth/otp/", "auth/password/", "webhooks/", "jobs/"];
const PUBLIC_EXACT = new Set(["auth/login", "auth/register", "auth/token/refresh", "auth/web-session", "billing/plans"]);
const AUTH_MARKERS = ["userContext(", "orgContext(", "adminContext(", "getSession(", "requireAdmin("];

describe("API route conventions", () => {
  it("finds the route files", () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it("exports only names Next.js allows from a route file", () => {
    for (const { rel, source } of files) {
      const names = [...source.matchAll(/export\s+(?:async\s+)?(?:function|const|let|var)\s+(\w+)/g)].map((m) => m[1]);
      for (const name of names) expect(ALLOWED_EXPORTS.has(name), `${rel} exports "${name}"`).toBe(true);
    }
  });

  it("authenticates every non-public endpoint", () => {
    for (const { rel, source } of files) {
      if (PUBLIC_EXACT.has(rel) || PUBLIC_PREFIXES.some((prefix) => rel.startsWith(prefix))) continue;
      expect(AUTH_MARKERS.some((marker) => source.includes(marker)), `${rel} has no authentication guard`).toBe(true);
    }
  });

  it("authenticates scheduled jobs with the CRON secret using a constant-time comparison", () => {
    const runner = readFileSync(path.resolve(__dirname, "../../src/server/jobs.ts"), "utf8");
    expect(runner).toContain("CRON_SECRET");
    expect(runner).toContain("timingSafeEqual");
    for (const { rel, source } of files.filter((f) => f.rel.startsWith("jobs/"))) expect(source, `${rel} must not do its own secret comparison`).not.toContain("CRON_SECRET");
  });

  it("exposes every scheduled job as GET (Vercel Cron only issues GET) through the shared runner", () => {
    for (const { rel, source } of files.filter((f) => f.rel.startsWith("jobs/"))) {
      expect(/export\s+const\s+GET\b/.test(source), `${rel} must export GET`).toBe(true);
      expect(source, rel).toContain("runJob(");
    }
  });

  it("registers every job in vercel.json", () => {
    const cron = JSON.parse(readFileSync(path.resolve(__dirname, "../../vercel.json"), "utf8")) as { crons: { path: string }[] };
    const registered = new Set(cron.crons.map((c) => c.path));
    for (const { rel } of files.filter((f) => f.rel.startsWith("jobs/"))) expect(registered.has(`/api/v1/${rel}`), rel).toBe(true);
  });

  it("verifies provider signatures on every webhook", () => {
    for (const { rel, source } of files.filter((f) => f.rel.startsWith("webhooks/"))) expect(/signature|svix|hmac|verify/i.test(source), rel).toBe(true);
  });

  it("never returns password hashes, token hashes or encrypted secrets in a response body", () => {
    for (const { rel, source } of files) {
      const successCalls = [...source.matchAll(/success\(([\s\S]*?)\)\s*;?\s*$/gm)].map((m) => m[1]).join("\n");
      expect(/passwordHash|tokenHash|payloadEncrypted|pushTokenEncrypted|externalPhoneEncrypted|recipientEncrypted/.test(successCalls), `${rel} may expose a secret field`).toBe(false);
    }
  });

  it("does not use localStorage or sessionStorage on the server", () => {
    for (const { rel, source } of files) expect(/localStorage|sessionStorage/.test(source), rel).toBe(false);
  });
});
