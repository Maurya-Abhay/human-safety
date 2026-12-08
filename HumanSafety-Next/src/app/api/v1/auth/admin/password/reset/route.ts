import { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { connectDb } from "@/server/db/mongoose";
import { AdminPasswordResetToken, Session, StaffAccount, AuditLog } from "@/server/db/models";
import { hashPassword } from "@/server/auth/password";
import { success, failure } from "@/lib/http";
import { validateOrigin, enforceRateLimit, rateLimitKey } from "@/server/security/request";

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const parsed = z.object({ token: z.string().min(32).max(200), newPassword: z.string().min(12).max(128) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "The password reset request is invalid.", 422);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const limited = await enforceRateLimit(rateLimitKey("admin-password-reset", ip), 5);
  if (!limited.success) return failure("RATE_LIMITED", "Too many attempts. Try again later.", 429);
  await connectDb();
  const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
  const token = await AdminPasswordResetToken.findOneAndUpdate(
    { tokenHash, usedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { usedAt: new Date() } },
    { new: true },
  );
  if (!token) return failure("RESET_TOKEN_INVALID", "This reset link is invalid, expired or already used.", 400);
  const staff = await StaffAccount.findOneAndUpdate(
    { _id: token.staffId, status: { $in: ["active", "invited"] } },
    { $set: { passwordHash: await hashPassword(parsed.data.newPassword), invitationPending: false, status: "active" } },
    { new: true },
  );
  if (!staff) return failure("ACCOUNT_UNAVAILABLE", "The account is unavailable.", 404);
  await Session.updateMany({ accountId: staff._id, accountType: "staff", revokedAt: null }, { $set: { revokedAt: new Date() } });
  await AuditLog.create({ actorId: staff._id, actorType: "system", action: "admin.password.reset", resourceType: "staff_account", resourceId: staff.id });
  return success({ reset: true, sessionsRevoked: true });
}
