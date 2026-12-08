import { NextRequest } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { verifyOtp } from "@/server/security/otp";
import { connectDb } from "@/server/db/mongoose";
import { OtpChallenge } from "@/server/db/models";
import { success, failure } from "@/lib/http";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";

const schema = z.object({
  target: z.string().trim().min(8).max(200),
  purpose: z.enum(["register", "login", "reset", "email"]),
  otp: z.string().regex(/^\d{6}$/),
}).superRefine(({ target, purpose }, context) => {
  const validTarget = purpose === "email"
    ? z.string().email().safeParse(target).success
    : /^\+[1-9]\d{7,14}$/.test(target);
  if (!validTarget) context.addIssue({ code: "custom", message: purpose === "email" ? "A valid email address is required." : "Use an international phone number." });
});

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "The verification request is invalid.", 422);
  const target = parsed.data.purpose === "email" ? parsed.data.target.toLowerCase() : parsed.data.target;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const [byTarget, byIp] = await Promise.all([
    enforceRateLimit(rateLimitKey("otp-verify", target.toLowerCase()), 8),
    enforceRateLimit(rateLimitKey("otp-verify-ip", ip), 30),
  ]);
  if (!byTarget.success || !byIp.success) return failure("RATE_LIMITED", "Too many verification attempts. Try again later.", 429);
  await connectDb();
  const now = new Date();
  const challenge = await OtpChallenge.findOne({ target, purpose: parsed.data.purpose, consumedAt: null, expiresAt: { $gt: now }, attempts: { $lt: 5 } }).sort({ createdAt: -1 }).select("+otpHash");
  if (!challenge) return failure("OTP_INVALID", "The verification code is invalid or expired.", 400);

  if (!verifyOtp(parsed.data.otp, challenge.otpHash)) {
    await OtpChallenge.updateOne({ _id: challenge._id, consumedAt: null, attempts: { $lt: 5 } }, { $inc: { attempts: 1 } });
    return failure("OTP_INVALID", "The verification code is invalid or expired.", 400);
  }

  const proof = randomBytes(32).toString("base64url");
  const proofHash = createHash("sha256").update(proof).digest("hex");
  const consumed = await OtpChallenge.updateOne(
    { _id: challenge._id, consumedAt: null, expiresAt: { $gt: now }, attempts: { $lt: 5 } },
    { $set: { consumedAt: now, proofHash, proofExpiresAt: new Date(now.getTime() + 10 * 60 * 1000), proofUsedAt: null } },
  );
  if (consumed.modifiedCount !== 1) return failure("OTP_ALREADY_USED", "The verification code has already been used.", 409);
  return success({ proofExpiresInSeconds: 600, proof });
}
