import type { NextRequest } from "next/server";
import { z } from "zod";
import { HttpError } from "@/lib/errors";
import { success } from "@/lib/http";
import { AuditLog, OtpChallenge, User } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { parseBody, route } from "@/server/mobile/http";
import { verifyOtp } from "@/server/security/otp";

export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "profile-phone-verify-code", limit: 6 } });
  const { phone, otp } = await parseBody(
    request,
    z.object({ phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/), otp: z.string().regex(/^\d{6}$/) }).strict(),
  );
  if (phone === ctx.user.phone) throw new HttpError(409, "PHONE_UNCHANGED", "This is already your phone number.");
  if (await User.exists({ phone, _id: { $ne: ctx.userId } })) {
    throw new HttpError(409, "PHONE_IN_USE", "This phone number cannot be used.");
  }

  const now = new Date();
  const challenge = await OtpChallenge.findOne({
    target: phone,
    userId: ctx.userId,
    purpose: "phone-change",
    consumedAt: null,
    expiresAt: { $gt: now },
    attempts: { $lt: 5 },
  }).sort({ createdAt: -1 }).select("+otpHash");
  if (!challenge) throw new HttpError(400, "OTP_INVALID", "The verification code is invalid or expired.");
  if (!verifyOtp(otp, challenge.otpHash)) {
    await OtpChallenge.updateOne({ _id: challenge._id, consumedAt: null, attempts: { $lt: 5 } }, { $inc: { attempts: 1 } });
    throw new HttpError(400, "OTP_INVALID", "The verification code is invalid or expired.");
  }

  const consumed = await OtpChallenge.updateOne(
    { _id: challenge._id, consumedAt: null, expiresAt: { $gt: now }, attempts: { $lt: 5 } },
    { $set: { consumedAt: now } },
  );
  if (consumed.modifiedCount !== 1) throw new HttpError(409, "OTP_ALREADY_USED", "The verification code has already been used.");

  let user;
  try {
    user = await User.findByIdAndUpdate(ctx.userId, { $set: { phone } }, { new: true }).select("_id phone");
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new HttpError(409, "PHONE_IN_USE", "This phone number cannot be used.");
    throw error;
  }
  if (!user) throw new HttpError(404, "ACCOUNT_NOT_FOUND", "The account could not be found.");

  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: "user.phone.updated",
    resourceType: "user",
    resourceId: ctx.userId,
    requestId: ctx.requestId,
    metadata: { fields: ["phone"] },
  });
  return success({ updated: true, phone: user.phone }, ctx.requestId);
});
