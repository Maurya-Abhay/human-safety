import { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { connectDb } from "@/server/db/mongoose";
import { OtpChallenge, User } from "@/server/db/models";
import { hashPassword } from "@/server/auth/password";
import { issueTokens, registerDevice } from "@/server/auth/tokens";
import { deviceSchema } from "@/server/mobile/schemas";
import { success, failure } from "@/lib/http";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";

const schema = z.object({
  phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/, "Use an international phone number, e.g. +919876543210."),
  displayName: z.string().trim().min(2).max(100),
  password: z.string().min(8).max(128),
  proof: z.string().min(20).max(200),
  device: deviceSchema,
});

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "The registration request is invalid.", 422, parsed.error.issues);
  const limited = await enforceRateLimit(rateLimitKey("register", parsed.data.phone), 3);
  if (!limited.success) return failure("RATE_LIMITED", "Too many registration attempts. Try again later.", 429);
  await connectDb();
  if (await User.exists({ phone: parsed.data.phone })) return failure("PHONE_IN_USE", "An account already exists for this number.", 409);

  const proofHash = createHash("sha256").update(parsed.data.proof).digest("hex");
  const verifiedProof = await OtpChallenge.findOneAndUpdate(
    { target: parsed.data.phone, purpose: "register", proofHash, consumedAt: { $ne: null }, proofUsedAt: null, proofExpiresAt: { $gt: new Date() } },
    { $set: { proofUsedAt: new Date() } },
    { new: true },
  );
  if (!verifiedProof) return failure("PROOF_INVALID", "A valid, unused registration proof is required.", 403);

  try {
    const user = await User.create({ phone: parsed.data.phone, displayName: parsed.data.displayName, passwordHash: await hashPassword(parsed.data.password), status: "active" });
    const device = await registerDevice(user.id, parsed.data.device);
    const tokens = await issueTokens(user.id, String(device._id));
    return success({ user: { id: user.id, phone: user.phone, displayName: user.displayName }, deviceId: String(device._id), ...tokens });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return failure("PHONE_IN_USE", "An account already exists for this number.", 409);
    throw error;
  }
}
