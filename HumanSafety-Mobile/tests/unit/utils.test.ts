import { buildE164, isE164, maskPhone } from "@/utils/phone";
import { isEmail, isOtp, isValidPassword } from "@/utils/validation";
import { formatCountdown, formatMoney } from "@/utils/format";
import { newIdempotencyKey } from "@/utils/ids";
import { describeError, isOutcomeUnknown } from "@/utils/errors-ui";
import { ApiError } from "@/api/errors";
import { normalizeApiOrigin, assertSecureOrigin } from "@/config/env";
import { translate } from "@/localization/I18nProvider";

describe("phone (backend rule /^\\+[1-9]\\d{7,14}$/)", () => {
  test("builds E.164 from country code + national number, dropping leading zeros and punctuation", () => {
    expect(buildE164("+91", "098765-43210")).toBe("+919876543210");
    expect(buildE164("91", "9876543210")).toBe("+919876543210");
  });
  test("validates", () => {
    expect(isE164("+919876543210")).toBe(true);
    for (const bad of ["9876543210", "+0123456789", "+91 98765", "+9112", "+" + "9".repeat(16)]) expect(isE164(bad)).toBe(false);
  });
  test("masks", () => expect(maskPhone("+919876543210")).not.toContain("98765"));
});

describe("validation", () => {
  test("password 8-128 chars", () => { expect(isValidPassword("a".repeat(7))).toBe(false); expect(isValidPassword("a".repeat(8))).toBe(true); expect(isValidPassword("a".repeat(129))).toBe(false); });
  test("otp / email", () => { expect(isOtp("123456")).toBe(true); expect(isOtp("12345")).toBe(false); expect(isEmail("a@b.co")).toBe(true); expect(isEmail("nope")).toBe(false); });
});

describe("format + ids", () => {
  test("countdown", () => expect(formatCountdown(61_000)).toBe("1:01"));
  test("money (paise to rupees)", () => expect(formatMoney(49900, "INR", "en-IN")).toMatch(/499/));
  test("idempotency keys satisfy the backend pattern and are unique", () => {
    const a = newIdempotencyKey("sos"), b = newIdempotencyKey("sos");
    expect(a).toMatch(/^[A-Za-z0-9._:-]{8,128}$/);
    expect(a).not.toBe(b);
  });
});

describe("error presentation", () => {
  const t = (k: string, v?: Record<string, string | number>) => translate("en", k as never, v);
  test("transport errors are localized and honest about unknown outcome", () => {
    const net = new ApiError({ kind: "network", code: "NETWORK_ERROR", message: "x" });
    expect(describeError(net, t)).toMatch(/connection/i);
    expect(isOutcomeUnknown(net)).toBe(true);
    expect(isOutcomeUnknown(new ApiError({ kind: "validation", status: 400, code: "X", message: "bad" }))).toBe(false);
  });
  test("server-provided specific messages are kept for 4xx", () => {
    expect(describeError(new ApiError({ kind: "conflict", status: 409, code: "X", message: "Already a member" }), t)).toBe("Already a member");
  });
  test("rate limit with retry-after", () => expect(describeError(new ApiError({ kind: "rateLimited", status: 429, code: "RATE_LIMITED", message: "", retryAfterSeconds: 30 }), t)).toContain("30"));
});

describe("config", () => {
  test("origin normalisation accepts origin or /api/v1 URL", () => {
    expect(normalizeApiOrigin("https://a.example.com/")).toBe("https://a.example.com");
    expect(normalizeApiOrigin("https://a.example.com/api/v1")).toBe("https://a.example.com");
  });
  test("HTTPS is required outside local development", () => {
    expect(() => assertSecureOrigin("http://prod.example.com", false)).toThrow();
    expect(() => assertSecureOrigin("http://prod.example.com", true)).toThrow();
    expect(() => assertSecureOrigin("http://10.0.2.2:3000", true)).not.toThrow();
    expect(() => assertSecureOrigin("http://172.16.32.236:3000", true)).not.toThrow();
    expect(() => assertSecureOrigin("http://192.168.1.50:3000", true)).not.toThrow();
    expect(() => assertSecureOrigin("http://172.16.32.236:3000", false)).toThrow();
    expect(() => assertSecureOrigin("https://prod.example.com", false)).not.toThrow();
    expect(() => assertSecureOrigin("", false)).toThrow();
  });
});
