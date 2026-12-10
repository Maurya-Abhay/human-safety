import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";

describe("public page CSP", () => {
  it("allows the no-key OpenStreetMap embeds used by public map pages", async () => {
    const headers = await nextConfig.headers?.();
    if (!headers) throw new Error("Next.js security headers are not configured.");

    const publicPage = headers.find((rule) => rule.source === "/((?!admin|api|_next).*)");
    const csp = publicPage?.headers?.find((header) => header.key === "Content-Security-Policy")?.value;

    expect(csp).toContain("frame-src 'self' https://www.openstreetmap.org");
  });
});
