import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { INVITE_CODE_PATTERN, hashInviteCode, inviteDeepLink, newInviteCode } from "@/server/mobile/family-invite-link";

describe("family invite links", () => {
  it("codes are unique 256-bit URL-safe values and match the join validator", () => {
    const a = newInviteCode(); const b = newInviteCode();
    expect(a).not.toEqual(b);
    expect(a).toMatch(INVITE_CODE_PATTERN);
    expect(INVITE_CODE_PATTERN.test("short")).toBe(false);
  });
  it("only a SHA-256 hash is derived for storage, never equal to the code", () => {
    const code = newInviteCode();
    expect(hashInviteCode(code)).toMatch(/^[a-f0-9]{64}$/);
    expect(hashInviteCode(code)).not.toContain(code);
    expect(hashInviteCode(code)).toBe(hashInviteCode(code));
  });
  it("builds an app deep link", () => {
    expect(inviteDeepLink("humansafety", "abc-_")).toBe("humansafety://family/join?code=abc-_");
  });
  it("joining is atomic, member-only and never touches location sharing", () => {
    const join = readFileSync(path.resolve(__dirname, "../../src/app/api/v1/families/join/route.ts"), "utf8");
    expect(join).toContain("findOneAndUpdate");
    expect(join).toContain('role: "member"');
    expect(join).toContain("sos: false");
    expect(join).not.toMatch(/FamilyLocationShare|LocationShare/);
  });
});
