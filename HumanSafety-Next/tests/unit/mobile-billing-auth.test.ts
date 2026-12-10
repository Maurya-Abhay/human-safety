import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const route = readFileSync(path.resolve(__dirname, "../../src/app/api/v1/billing/subscriptions/route.ts"), "utf8");

describe("mobile Razorpay subscription route", () => {
  it("authenticates both listing and checkout with the bearer-compatible mobile context", () => {
    expect(route).toContain('import { userContext } from "@/server/mobile/context"');
    expect(route).toContain("const ctx = await userContext(request);");
    expect(route).toContain('userContext(request, { rate: { key: "billing-subscriptions", limit: 5 } })');
    expect(route).not.toContain("getSession(USER_COOKIE)");
  });
});
