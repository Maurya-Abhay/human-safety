import { NextRequest } from "next/server";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { connectDb } from "@/server/db/mongoose";
import { OtpChallenge, User } from "@/server/db/models";
import { getSession, USER_COOKIE } from "@/server/auth/session";
import { hashOtp } from "@/server/security/otp";
import { EmailDeliveryError, emailDeliveryConfigured, sendTransactionalEmail } from "@/server/email/mailer";
import { success, failure } from "@/lib/http";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const auth = await getSession(USER_COOKIE);
  if (!auth || auth.session.accountType !== "user") return failure("UNAUTHENTICATED", "Authentication required.", 401);
  const parsed = z.object({ email: z.string().trim().email().max(254) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "Enter a valid email address.", 422);
  const email = parsed.data.email.toLowerCase();
  const limited = await enforceRateLimit(rateLimitKey("email-verify", `${String(auth.account._id)}:${email}`), 3);
  if (!limited.success) return failure("RATE_LIMITED", "Too many verification emails. Try again later.", 429);
  if (!emailDeliveryConfigured()) return failure("EMAIL_NOT_CONFIGURED", "Email verification is temporarily unavailable.", 503);
  await connectDb();
  if (await User.exists({ email, _id: { $ne: auth.account._id } })) return failure("EMAIL_IN_USE", "This email address cannot be used.", 409);
  await OtpChallenge.updateMany({ target: email, purpose: "email", consumedAt: null }, { $set: { consumedAt: new Date() } });
  const otp = String(randomInt(100000, 999999));
  const challenge = await OtpChallenge.create({ target: email, otpHash: hashOtp(otp), purpose: "email", expiresAt: new Date(Date.now() + 10 * 60 * 1000) });
  try {
    await sendTransactionalEmail({
      to: email,
      subject: "Verify your HumanSafety email address",
      text: `Your HumanSafety email verification code is ${otp}. It expires in 10 minutes. Do not share this code.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#17212b"><h2>Verify your email address</h2><p>Your verification code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${otp}</p><p>This code expires in 10 minutes. Never share it.</p></div>`,
    });
  } catch (error) {
    await OtpChallenge.deleteOne({ _id: challenge._id });
    console.error("Profile email verification delivery failed", error instanceof EmailDeliveryError ? error.code : error instanceof Error ? error.name : "unknown error");
    return failure("EMAIL_DELIVERY_UNAVAILABLE", "The verification email could not be delivered.", 503);
  }
  return success({ requested: true, expiresInSeconds: 600 });
}
