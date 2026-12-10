import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  env: {
    EMAIL_PROVIDER: "ethereal",
    ETHEREAL_USER: "test-inbox@ethereal.email",
    ETHEREAL_PASSWORD: "test-password",
    ETHEREAL_FROM_EMAIL: "HumanSafety <test-inbox@ethereal.email>",
    RESEND_API_KEY: undefined,
    RESEND_FROM_EMAIL: undefined,
  },
  createTransport: vi.fn(),
  getTestMessageUrl: vi.fn(),
  sendMail: vi.fn(),
}));

vi.mock("@/lib/env", () => ({ env: mocks.env }));
vi.mock("nodemailer", () => ({
  default: {
    createTransport: mocks.createTransport,
    getTestMessageUrl: mocks.getTestMessageUrl,
  },
}));

import { emailDeliveryConfigured, sendTransactionalEmail } from "@/server/email/mailer";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Ethereal email delivery", () => {
  beforeEach(() => {
    Object.assign(mocks.env, {
      EMAIL_PROVIDER: "ethereal",
      ETHEREAL_USER: "test-inbox@ethereal.email",
      ETHEREAL_PASSWORD: "test-password",
      ETHEREAL_FROM_EMAIL: "HumanSafety <test-inbox@ethereal.email>",
    });
    mocks.sendMail.mockReset().mockResolvedValue({ messageId: "ethereal-message-1" });
    mocks.createTransport.mockReset().mockReturnValue({ sendMail: mocks.sendMail });
    mocks.getTestMessageUrl.mockReset().mockReturnValue("https://ethereal.email/message/preview");
    vi.stubEnv("NODE_ENV", "development");
  });

  it("sends through Ethereal SMTP and returns a preview link", async () => {
    const result = await sendTransactionalEmail({
      to: "recipient@example.com",
      subject: "Safety update",
      text: "A test message",
      html: "<p>A test message</p>",
    });

    expect(result).toEqual({ id: "ethereal-message-1", previewUrl: "https://ethereal.email/message/preview" });
    expect(mocks.createTransport).toHaveBeenCalledWith(expect.objectContaining({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
    }));
    expect(mocks.sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: "recipient@example.com" }));
    expect(mocks.getTestMessageUrl).toHaveBeenCalled();
  });

  it("requires credentials and refuses to send Ethereal messages in production", async () => {
    expect(emailDeliveryConfigured()).toBe(true);
    mocks.env.ETHEREAL_PASSWORD = "";
    expect(emailDeliveryConfigured()).toBe(false);

    mocks.env.ETHEREAL_PASSWORD = "test-password";
    vi.stubEnv("NODE_ENV", "production");
    await expect(sendTransactionalEmail({
      to: "recipient@example.com",
      subject: "Safety update",
      text: "A test message",
      html: "<p>A test message</p>",
    })).rejects.toThrow("Ethereal email is only available outside production.");
    expect(mocks.createTransport).not.toHaveBeenCalled();
  });
});
