import { NextRequest } from "next/server";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { connectDb } from "@/server/db/mongoose";
import { OtpChallenge } from "@/server/db/models";
import { success, failure } from "@/lib/http";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";
import { getDevelopmentFixedOtp, hashOtp } from "@/server/security/otp";
import { EmailDeliveryError, sendTransactionalEmail } from "@/server/email/mailer";
import { sendSmsMessage } from "@/server/sms/twilio";

const schema = z.object({
  target: z.string().trim().min(8).max(200),
  purpose: z.enum(["register", "login", "reset", "email"]),
}).superRefine(({ target, purpose }, context) => {
  const validTarget = purpose === "email"
    ? z.string().email().safeParse(target).success
    : /^\+[1-9]\d{7,14}$/.test(target);
  if (!validTarget) context.addIssue({ code: "custom", message: purpose === "email" ? "A valid email address is required." : "Use an international phone number." });
});

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "The request could not be processed.", 422);
  const target = parsed.data.purpose === "email" ? parsed.data.target.toLowerCase() : parsed.data.target;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const [byTarget, byIp] = await Promise.all([
    enforceRateLimit(rateLimitKey(`otp:${parsed.data.purpose}`, target.toLowerCase()), 3),
    enforceRateLimit(rateLimitKey("otp-request-ip", ip), 20),
  ]);
  if (!byTarget.success || !byIp.success) return failure("RATE_LIMITED", "Too many code requests. Try again later.", 429);

  await connectDb();
  const fixedOtp = getDevelopmentFixedOtp();
  const otp = fixedOtp ?? String(randomInt(100000, 999999));
  const challenge = await OtpChallenge.create({ target, otpHash: hashOtp(otp), purpose: parsed.data.purpose, expiresAt: new Date(Date.now() + 10 * 60 * 1000) });
  try {
    if (fixedOtp) {
      console.log(`[development] OTP for ${target}: ${fixedOtp}`);
      return success({ expiresInSeconds: 600, delivery: "development-console" });
    }
    if (parsed.data.purpose === "email") {
      await sendTransactionalEmail({
        to: target,
        subject: "Your HumanSafety verification code",
        text: `Your HumanSafety verification code is ${otp}. It expires in 10 minutes. Do not share this code.`,
        html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#17212b"><h2>HumanSafety verification</h2><p>Your verification code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${otp}</p><p>This code expires in 10 minutes. Never share it with anyone.</p></div>`,
      });
    } else {
      await sendSmsMessage(target, `Your HumanSafety verification code is ${otp}. It expires in 10 minutes. Do not share this code.`);
    }
  } catch (error) {
    await OtpChallenge.deleteOne({ _id: challenge._id });
    console.error("OTP provider delivery failed", error instanceof EmailDeliveryError ? error.code : error instanceof Error ? error.name : "unknown");
    return failure("OTP_DELIVERY_UNAVAILABLE", "The verification code could not be delivered. Check provider configuration and try again.", 503);
  }
  return success({ expiresInSeconds: 600, delivery: "provider-accepted" });
}
