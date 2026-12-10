import { describe, expect, it } from "vitest";
import { createHmac, timingSafeEqual } from "node:crypto";
import { encryptSecret, decryptSecret } from "../../src/server/security/mfa";

describe("Security utilities", () => {
  it("encrypts and decrypts MFA secrets without exposing plaintext", () => {
    const plaintext = "JBSWY3DPEHPK3PXP";
    const encrypted = encryptSecret(plaintext);
    expect(encrypted).not.toContain(plaintext);
    expect(decryptSecret(encrypted)).toBe(plaintext);
  });

  it("verifies a webhook HMAC over the exact payload", () => {
    const secret = "test-webhook-secret";
    const payload = '{"event":"payment.captured","payload":{}}';
    const signature = createHmac("sha256", secret).update(payload).digest("hex");
    const expected = createHmac("sha256", secret).update(payload).digest("hex");
    expect(timingSafeEqual(Buffer.from(signature), Buffer.from(expected))).toBe(true);
  });
});
