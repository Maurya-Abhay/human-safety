import type { NextRequest } from "next/server";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { HttpError } from "@/lib/errors";
import { success } from "@/lib/http";
import { OtpChallenge, User } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { parseBody, route } from "@/server/mobile/http";
import { hashOtp } from "@/server/security/otp";
import { enforceRateLimit, rateLimitKey } from "@/server/security/request";
import { sendSmsMessage } from "@/server/sms/twilio";

export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const { phone } = await parseBody(request, z.object({ phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/) }).strict());
  if (phone === ctx.user.phone) throw new HttpError(409, "PHONE_UNCHANGED", "This is already your phone number.");
  if (await User.exists({ phone, _id: { $ne: ctx.userId } })) {
    throw new HttpError(409, "PHONE_IN_USE", "This phone number cannot be used.");
  }

  const limited = await enforceRateLimit(rateLimitKey("profile-phone-verify", `${ctx.userId}:${phone}`), 3);
  if (!limited.success) throw new HttpError(429, "RATE_LIMITED", "Too many verification codes requested. Try again later.");

  await OtpChallenge.updateMany(
    { target: phone, userId: ctx.userId, purpose: "phone-change", consumedAt: null },
    { $set: { consumedAt: new Date() } },
  );
  const otp = String(randomInt(100000, 999999));
  const challenge = await OtpChallenge.create({
    target: phone,
    userId: ctx.userId,
    otpHash: hashOtp(otp),
    purpose: "phone-change",
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });
  try {
    await sendSmsMessage(phone, `Your HumanSafety phone change verification code is ${otp}. It expires in 10 minutes. Do not share this code.`);
  } catch (error) {
    await OtpChallenge.deleteOne({ _id: challenge._id });
    console.error("Profile phone verification delivery failed", error instanceof Error ? error.name : "unknown error");
    throw new HttpError(503, "OTP_DELIVERY_UNAVAILABLE", "The verification code could not be delivered. Check provider configuration and try again.");
  }

  return success({ requested: true, expiresInSeconds: 600 }, ctx.requestId);
});
