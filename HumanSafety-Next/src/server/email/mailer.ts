import "server-only";
import { env } from "@/lib/env";
import nodemailer from "nodemailer";

export { escapeHtml } from "@/server/email/html";

type TransactionalEmailInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

export class EmailDeliveryError extends Error {
  constructor(readonly code: string) {
    super("The email provider could not accept the message.");
    this.name = "EmailDeliveryError";
  }
}

export function emailDeliveryConfigured() {
  if (env.EMAIL_PROVIDER === "resend") return Boolean(env.RESEND_API_KEY && env.RESEND_FROM_EMAIL);
  if (env.EMAIL_PROVIDER === "ethereal") return Boolean(env.ETHEREAL_USER && env.ETHEREAL_PASSWORD);
  return false;
}

export async function sendTransactionalEmail(input: TransactionalEmailInput) {
  if (!emailDeliveryConfigured()) {
    throw new Error("Email is not configured for the selected provider.");
  }

  if (env.EMAIL_PROVIDER === "ethereal") {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Ethereal email is only available outside production.");
    }

    const user = env.ETHEREAL_USER;
    const password = env.ETHEREAL_PASSWORD;
    if (!user || !password) throw new Error("Ethereal test email credentials are missing.");

    const transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: { user, pass: password },
    });

    try {
      const info = await transporter.sendMail({
        from: env.ETHEREAL_FROM_EMAIL || `HumanSafety <${user}>`,
        to: input.to,
        subject: input.subject,
        text: input.text,
        html: input.html,
      });
      const previewUrl = nodemailer.getTestMessageUrl(info);
      if (previewUrl && process.env.NODE_ENV !== "test") {
        console.info("Ethereal email preview:", previewUrl);
      }
      return { id: info.messageId, previewUrl: previewUrl || undefined };
    } catch (error) {
      const providerCode = error && typeof error === "object" && "code" in error && typeof error.code === "string" && /^[a-z0-9_-]{1,40}$/i.test(error.code)
        ? error.code.toUpperCase()
        : "DELIVERY_FAILED";
      console.error("Ethereal email delivery failed", providerCode);
      throw new EmailDeliveryError(`ETHEREAL_${providerCode}`);
    }
  }

  if (env.EMAIL_PROVIDER !== "resend" || !env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
    throw new Error("Resend email is not configured.");
  }

  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.RESEND_FROM_EMAIL,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
      cache: "no-store",
    });
  } catch (error) {
    console.error("Resend request failed", error instanceof Error ? error.name : "unknown");
    throw new EmailDeliveryError("RESEND_NETWORK_ERROR");
  }

  const result = await response.json().catch(() => ({})) as { id?: unknown; name?: unknown };
  if (!response.ok || typeof result.id !== "string" || !result.id) {
    const providerCode = typeof result.name === "string" && /^[a-z0-9_-]{1,40}$/i.test(result.name)
      ? result.name.toUpperCase()
      : "REJECTED";
    console.error("Resend rejected an email", response.status, providerCode);
    throw new EmailDeliveryError(`RESEND_${response.status}_${providerCode}`);
  }
  return { id: result.id };
}
