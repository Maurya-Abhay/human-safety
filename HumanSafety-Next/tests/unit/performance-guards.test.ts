import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as models from "@/server/db/models";

const SRC = path.resolve(__dirname, "../../src");
const read = (relative: string) => readFileSync(path.join(SRC, relative), "utf8");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? files(full) : [full];
  });
}

describe("public pages stay static and fast", () => {
  it("the root layout does not force dynamic rendering", () => {
    const root = read("app/layout.tsx");
    expect(root).not.toMatch(/connection\(\)|force-dynamic|cookies\(\)|headers\(\)/);
  });

  it("no public page or public component reads request data", () => {
    const targets = [...files(path.join(SRC, "app/(public)")), ...files(path.join(SRC, "components/public"))].filter((f) => /\.tsx?$/.test(f));
    for (const file of targets) expect(readFileSync(file, "utf8"), file).not.toMatch(/force-dynamic|cookies\(\)|headers\(\)|connection\(\)|unstable_noStore/);
  });

  it("only admin and sign-in routes are matched by the nonce-CSP proxy", () => {
    const proxy = read("proxy.ts");
    const matcher = proxy.slice(proxy.indexOf("matcher"));
    expect(matcher).toContain("/api/:path*");
    expect(matcher).toContain("/admin");
    expect(matcher).not.toMatch(/\(\?!/); // not a catch-all that would make every public page dynamic
  });

  it("authenticated areas render dynamically so the nonce applies", () => {
    expect(read("app/(admin)/admin/layout.tsx")).toContain('force-dynamic');
    expect(read("app/(auth)/layout.tsx")).toContain('force-dynamic');
  });
});

describe("indexes cover the hot queries", () => {
  const keysOf = (model: string) => ((models as unknown as Record<string, { schema: { indexes(): [Record<string, number | string>][] } }>)[model].schema.indexes().map((i) => Object.keys(i[0]).join(",")));

  it.each([
    ["NotificationOutbox", "state,nextAttemptAt"],
    ["CheckIn", "state,dueAt"],
    ["CheckIn", "state,overdueAt"],
    ["AuditLog", "resourceType,resourceId,createdAt"],
    ["TrustedContact", "contactUserId,state"],
    ["LocationShare", "recipientIds"],
    ["PaymentOrder", "status,createdAt"],
    ["FamilyMember", "userId,state"],
    ["User", "createdAt,_id"],
    ["Emergency", "state,createdAt"],
    ["Emergency", "publicShareTokenHash"],
  ])("%s has an index on %s", (model, keys) => {
    expect(keysOf(model)).toContain(keys);
  });
});
