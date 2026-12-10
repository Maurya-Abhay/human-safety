import { NextRequest } from "next/server";
import { describe, expect, it, beforeAll } from "vitest";

beforeAll(() => {
  process.env.NEXT_PUBLIC_APP_URL = "https://app.example.test";
});

async function run(path: string, init: { method?: string; headers?: Record<string, string> } = {}) {
  const { proxy } = await import("@/proxy");
  return proxy(new NextRequest(`https://app.example.test${path}`, init));
}

describe("proxy cache policy for API responses", () => {
  it("lets anonymous GETs of the public static endpoints be cached", async () => {
    for (const path of ["/api/v1/public/config", "/api/v1/public/faq", "/api/v1/public/pricing", "/api/v1/billing/plans", "/api/v1/public/maintenance"]) {
      const cc = (await run(path)).headers.get("Cache-Control") ?? "";
      expect(cc, path).toMatch(/s-maxage=/);
      expect(cc, path).not.toMatch(/no-store/);
    }
  });

  it("never caches when the request carries credentials", async () => {
    expect((await run("/api/v1/public/config", { headers: { authorization: "Bearer x" } })).headers.get("Cache-Control")).toBe("no-store");
    expect((await run("/api/v1/public/config", { headers: { cookie: "a=b" } })).headers.get("Cache-Control")).toBe("no-store");
  });

  it("keeps no-store for everything personal, dynamic or mutating", async () => {
    for (const path of ["/api/v1/profile", "/api/v1/emergencies", "/api/v1/public/emergency/abc", "/api/v1/public/emergency-directory", "/api/v1/public/geocode", "/api/v1/health/ready", "/api/v1/auth/session"]) {
      expect((await run(path)).headers.get("Cache-Control"), path).toBe("no-store");
    }
  });

  it("still rejects cross-origin mutations", async () => {
    const res = await run("/api/v1/public/contact", { method: "POST", headers: { origin: "https://evil.example" } });
    expect(res.status).toBe(403);
  });
});
