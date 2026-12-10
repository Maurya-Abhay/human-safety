import { describe, expect, it } from "vitest";
import { contentTypeFromBytes, isDuplicateAttachmentError, safeAttachmentFilename } from "@/server/storage/attachments";
import { hasUrgentSafetyCue, URGENT_SAFETY_RESPONSE } from "@/server/ai/safety";
import { hashOtp, verifyOtp } from "@/server/security/otp";
import { rateLimitKey } from "@/server/security/request";

describe("private attachment validation helpers", () => {
  it("recognizes only the supported file signatures", () => {
    expect(contentTypeFromBytes(Buffer.from("%PDF-1.7"))).toBe("application/pdf");
    expect(contentTypeFromBytes(Buffer.from([0xff, 0xd8, 0xff, 0x00]))).toBe("image/jpeg");
    expect(contentTypeFromBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(contentTypeFromBytes(Buffer.from("RIFFxxxxWEBP"))).toBe("image/webp");
    expect(contentTypeFromBytes(Buffer.from("<svg>"))).toBeNull();
  });

  it("removes path components and classifies duplicate database keys", () => {
    expect(safeAttachmentFilename("../../report.pdf")).toBe("report.pdf");
    expect(safeAttachmentFilename("report.pdf\r\n.exe")).not.toMatch(/[\r\n\\/"]/);
    expect(isDuplicateAttachmentError({ code: 11000 })).toBe(true);
    expect(isDuplicateAttachmentError({ code: 500 })).toBe(false);
  });
});

describe("urgent safety and OTP helpers", () => {
  it("selects the fixed emergency-safe response for urgent cues", () => {
    expect(hasUrgentSafetyCue("I am having chest pain")).toBe(true);
    expect(hasUrgentSafetyCue("I need help finding the safety guide")).toBe(false);
    expect(URGENT_SAFETY_RESPONSE).toContain("local emergency number");
  });

  it("verifies hashed OTPs without accepting an incorrect value", () => {
    const hash = hashOtp("123456");
    expect(verifyOtp("123456", hash)).toBe(true);
    expect(verifyOtp("123457", hash)).toBe(false);
    expect(verifyOtp("123456", "invalid")).toBe(false);
  });
});

describe("privacy-preserving rate-limit keys", () => {
  it("does not put the original identifier in the Redis key", () => {
    const key = rateLimitKey("otp", "+919876543210");
    expect(key).toMatch(/^otp:[a-f0-9]{64}$/);
    expect(key).not.toContain("+919876543210");
  });
});
