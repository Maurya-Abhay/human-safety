import { NextRequest } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { connectDb } from "@/server/db/mongoose";
import { AdminPasswordResetToken, StaffAccount } from "@/server/db/models";
import { env } from "@/lib/env";
import { success, failure } from "@/lib/http";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";
import { emailDeliveryConfigured, escapeHtml, sendTransactionalEmail } from "@/server/email/mailer";

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const parsed = z.object({ email: z.string().email().max(254) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "Enter a valid email address.", 422);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const limited = await enforceRateLimit(rateLimitKey("admin-password-forgot", ip), 3);
  if (!limited.success) return failure("RATE_LIMITED", "Too many requests. Try again later.", 429);
  if (!emailDeliveryConfigured()) {
    return failure("EMAIL_NOT_CONFIGURED", "Password reset email is temporarily unavailable. Contact the system administrator.", 503);
  }

  await connectDb();
  const email = parsed.data.email.toLowerCase();
  const staff = await StaffAccount.findOne({ email, status: "active" }).select("_id name email").lean();
  if (staff) {
    const rawToken = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");
    await AdminPasswordResetToken.updateMany({ staffId: staff._id, usedAt: null }, { $set: { usedAt: new Date() } });
    await AdminPasswordResetToken.create({ staffId: staff._id, tokenHash, expiresAt: new Date(Date.now() + 30 * 60 * 1000) });
    const resetUrl = new URL(`/admin-reset-password?token=${encodeURIComponent(rawToken)}`, env.NEXT_PUBLIC_APP_URL).toString();
    try {
      await sendTransactionalEmail({
        to: email,
        subject: "Reset your HumanSafety administrator password",
        text: `Hello ${staff.name}, use this link to reset your password. The link expires in 30 minutes: ${resetUrl}. If you did not request this, ignore this email.`,
        html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#17212b"><h2>Reset your HumanSafety password</h2><p>Hello ${escapeHtml(staff.name)},</p><p>Use the button below to choose a new administrator password. This link expires in 30 minutes and can be used once.</p><p><a href="${escapeHtml(resetUrl)}" style="display:inline-block;background:#0f766e;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:600">Reset password</a></p><p>If you did not request this email, you can ignore it.</p></div>`,
      });
    } catch (error) {
      console.error("Admin password reset email delivery failed", error instanceof Error ? error.message : "unknown error");
      // Do not disclose whether an email address belongs to an active staff account.
      return success({ accepted: true, message: "If an active staff account matches that address, a reset email has been requested." });
    }
  }
  return success({ accepted: true, message: "If an active staff account matches that address, a reset email has been sent." });
}
