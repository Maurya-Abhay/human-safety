import { NextRequest } from "next/server";
import { z } from "zod";
import { randomInt } from "node:crypto";
import { connectDb } from "@/server/db/mongoose";
import { OtpChallenge } from "@/server/db/models";
import { getDevelopmentFixedOtp, hashOtp } from "@/server/security/otp";
import { sendSmsMessage } from "@/server/sms/twilio";
import { success, failure } from "@/lib/http";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";

const schema = z.object({ phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/) });

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const byIp = await enforceRateLimit(rateLimitKey("password-reset-ip", ip), 20);
  if (!byIp.success) return success({ requested: true });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return success({ requested: true });
  const limited = await enforceRateLimit(rateLimitKey("password-reset", parsed.data.phone), 3);
  if (!limited.success) return success({ requested: true });
  await connectDb();
  const fixedOtp = getDevelopmentFixedOtp();
  const otp = fixedOtp ?? String(randomInt(100000, 999999));
  const challenge = await OtpChallenge.create({ target: parsed.data.phone, otpHash: hashOtp(otp), purpose: "reset", expiresAt: new Date(Date.now() + 10 * 60 * 1000) });
  try {
    if (fixedOtp) {
      console.log(`[development] Password reset OTP for ${parsed.data.phone}: ${fixedOtp}`);
      return success({ requested: true, expiresInSeconds: 600 });
    }
    await sendSmsMessage(parsed.data.phone, `Your HumanSafety password reset code is ${otp}. It expires in 10 minutes. Do not share this code.`);
  } catch (error) {
    await OtpChallenge.deleteOne({ _id: challenge._id });
    console.error("Password reset SMS delivery failed", error instanceof Error ? error.name : "unknown");
    return failure("OTP_DELIVERY_UNAVAILABLE", "The reset code could not be delivered. Try again later.", 503);
  }
  return success({ requested: true, expiresInSeconds: 600 });
}
