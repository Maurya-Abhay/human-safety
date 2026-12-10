import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { scanRoutes } from "../../scripts/route-scan";

describe("API.md", () => {
  const doc = readFileSync(path.resolve(__dirname, "../../../docs/API.md"), "utf8");
  it("lists every route and method (run `npm run docs:api` after adding one)", () => {
    const missing = scanRoutes().filter((r) => !doc.includes(`\`${r.method} ${r.path}\``)).map((r) => `${r.method} ${r.path}`);
    expect(missing).toEqual([]);
  });
});
