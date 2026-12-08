import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDb } from "@/server/db/mongoose";
import { OtpChallenge, User, AuditLog } from "@/server/db/models";
import { hashPassword } from "@/server/auth/password";
import { revokeAllDevices } from "@/server/auth/tokens";
import { verifyOtp } from "@/server/security/otp";
import { success, failure } from "@/lib/http";
import { validateOrigin, enforceRateLimit, rateLimitKey } from "@/server/security/request";

const schema = z.object({
  phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/),
  otp: z.string().regex(/^\d{6}$/),
  newPassword: z.string().min(8).max(128),
});

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "The reset request is invalid.", 422);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const [byPhone, byIp] = await Promise.all([
    enforceRateLimit(rateLimitKey("password-reset", parsed.data.phone), 5),
    enforceRateLimit(rateLimitKey("password-reset-ip", ip), 20),
  ]);
  if (!byPhone.success || !byIp.success) return failure("RATE_LIMITED", "Too many reset attempts. Try again later.", 429);
  await connectDb();
  const now = new Date();
  const challenge = await OtpChallenge.findOne({ target: parsed.data.phone, purpose: "reset", consumedAt: null, expiresAt: { $gt: now }, attempts: { $lt: 5 } }).sort({ createdAt: -1 }).select("+otpHash");
  if (!challenge) return failure("OTP_INVALID", "The verification code is invalid or expired.", 400);

  if (!verifyOtp(parsed.data.otp, challenge.otpHash)) {
    await OtpChallenge.updateOne({ _id: challenge._id, consumedAt: null, attempts: { $lt: 5 } }, { $inc: { attempts: 1 } });
    return failure("OTP_INVALID", "The verification code is invalid or expired.", 400);
  }
  const consumed = await OtpChallenge.updateOne({ _id: challenge._id, consumedAt: null, expiresAt: { $gt: now }, attempts: { $lt: 5 } }, { $set: { consumedAt: now } });
  if (consumed.modifiedCount !== 1) return failure("OTP_ALREADY_USED", "The verification code has already been used.", 409);

  const user = await User.findOne({ phone: parsed.data.phone, status: "active" });
  if (!user) return success({ reset: true, message: "If the account is eligible, the password reset has been processed." });
  await User.updateOne({ _id: user._id }, { $set: { passwordHash: await hashPassword(parsed.data.newPassword) } });
  await revokeAllDevices(String(user._id));
  await AuditLog.create({ actorId: user._id, actorType: "user", action: "user.password.reset", resourceType: "user_account", resourceId: user.id });
  return success({ reset: true, message: "If the account is eligible, the password reset has been processed." });
}
