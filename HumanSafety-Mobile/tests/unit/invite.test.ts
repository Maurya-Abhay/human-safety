import { extractInviteCode } from "@/features/shared/invite";

const code = "A".repeat(20) + "b_-" + "9".repeat(20);

describe("family invite QR parsing", () => {
  test("accepts the deep link and the bare code", () => {
    expect(code).toHaveLength(43);
    expect(extractInviteCode(`humansafety://family/join?code=${code}`)).toBe(code);
    expect(extractInviteCode(`  ${code}  `)).toBe(code);
  });
  test("rejects other links, short codes and look-alike hosts", () => {
    expect(extractInviteCode("https://evil.example/family/join?code=" + code)).toBeNull();
    expect(extractInviteCode("humansafety://family/join?code=short")).toBeNull();
    expect(extractInviteCode("humansafety://other/join?code=" + code)).toBeNull();
    expect(extractInviteCode("hello")).toBeNull();
  });
});
