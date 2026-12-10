import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  env: {
    EMAIL_PROVIDER: "resend",
    RESEND_API_KEY: "test-key-not-sent",
    RESEND_FROM_EMAIL: "HumanSafety <test@example.com>",
  },
}));

import { EmailDeliveryError, sendTransactionalEmail } from "@/server/email/mailer";

afterEach(() => vi.unstubAllGlobals());

describe("Resend email delivery", () => {
  const message = {
    to: "recipient@example.com",
    subject: "Test",
    text: "Test message",
    html: "<p>Test message</p>",
  };

  it("returns the provider id when Resend accepts a message", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "email_test_123" }), { status: 200 }),
    ));
    await expect(sendTransactionalEmail(message)).resolves.toEqual({ id: "email_test_123" });
  });

  it("surfaces a sanitized provider rejection code for sender/domain diagnostics", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ name: "domain_not_verified", message: "provider detail" }), { status: 403 }),
    ));
    await expect(sendTransactionalEmail(message)).rejects.toMatchObject({
      name: "EmailDeliveryError",
      code: "RESEND_403_DOMAIN_NOT_VERIFIED",
    } satisfies Partial<EmailDeliveryError>);
  });
});
