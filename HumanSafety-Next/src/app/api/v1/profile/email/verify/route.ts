import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDb } from "@/server/db/mongoose";
import { OtpChallenge, User, AuditLog } from "@/server/db/models";
import { getSession, USER_COOKIE } from "@/server/auth/session";
import { verifyOtp } from "@/server/security/otp";
import { success, failure } from "@/lib/http";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const auth = await getSession(USER_COOKIE);
  if (!auth || auth.session.accountType !== "user") return failure("UNAUTHENTICATED", "Authentication required.", 401);
  const parsed = z.object({ email: z.string().trim().email().max(254), otp: z.string().regex(/^\d{6}$/) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "A valid email and six-digit code are required.", 422);
  const email = parsed.data.email.toLowerCase();
  const limited = await enforceRateLimit(rateLimitKey("email-verify-code", `${String(auth.account._id)}:${email}`), 6);
  if (!limited.success) return failure("RATE_LIMITED", "Too many verification attempts. Try again later.", 429);
  await connectDb();
  if (await User.exists({ email, _id: { $ne: auth.account._id } })) return failure("EMAIL_IN_USE", "This email address cannot be used.", 409);
  const now = new Date();
  const challenge = await OtpChallenge.findOne({ target: email, purpose: "email", consumedAt: null, expiresAt: { $gt: now }, attempts: { $lt: 5 } }).sort({ createdAt: -1 }).select("+otpHash");
  if (!challenge) return failure("OTP_INVALID", "The verification code is invalid or expired.", 400);
  if (!verifyOtp(parsed.data.otp, challenge.otpHash)) {
    await OtpChallenge.updateOne({ _id: challenge._id, consumedAt: null, attempts: { $lt: 5 } }, { $inc: { attempts: 1 } });
    return failure("OTP_INVALID", "The verification code is invalid or expired.", 400);
  }
  const consumed = await OtpChallenge.updateOne({ _id: challenge._id, consumedAt: null, expiresAt: { $gt: now }, attempts: { $lt: 5 } }, { $set: { consumedAt: now } });
  if (consumed.modifiedCount !== 1) return failure("OTP_ALREADY_USED", "The verification code has already been used.", 409);
  let user;
  try {
    user = await User.findByIdAndUpdate(auth.account._id, { $set: { email } }, { new: true }).select("_id displayName email");
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return failure("EMAIL_IN_USE", "This email address cannot be used.", 409);
    throw error;
  }
  if (!user) return failure("ACCOUNT_NOT_FOUND", "The account could not be found.", 404);
  await AuditLog.create({ actorId: user._id, actorType: "user", action: "user.email.verified", resourceType: "user", resourceId: user.id });
  return success({ verified: true, email: user.email });
}
