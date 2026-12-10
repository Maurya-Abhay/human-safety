import { NextRequest } from "next/server";
import { z } from "zod";
import { success, failure } from "@/lib/http";
import { requireAdmin } from "@/server/auth/admin";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { connectDb } from "@/server/db/mongoose";
import { AuditLog, Session, StaffAccount } from "@/server/db/models";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";

const schema = z.object({
  currentPassword: z.string().min(8).max(128),
  newPassword: z.string().min(12).max(128),
  confirmPassword: z.string().min(12).max(128),
}).refine((value) => value.newPassword === value.confirmPassword, {
  path: ["confirmPassword"],
  message: "New password entries do not match.",
}).refine((value) => value.currentPassword !== value.newPassword, {
  path: ["newPassword"],
  message: "Choose a password different from your current password.",
});

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const auth = await requireAdmin();
  if (!auth || auth.session.accountType !== "staff") return failure("UNAUTHENTICATED", "Sign in to the Admin Console.", 401);
  const staffId = String(auth.account._id);
  const limit = await enforceRateLimit(rateLimitKey("admin-password-change", staffId), 5);
  if (!limit.success) return failure("RATE_LIMITED", "Too many password changes. Try again later.", 429);

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "Enter your current password and matching new passwords (at least 12 characters).", 422, parsed.error.issues);

  await connectDb();
  const staff = await StaffAccount.findById(staffId).select("+passwordHash");
  if (!staff || staff.status !== "active" || !(await verifyPassword(parsed.data.currentPassword, staff.passwordHash))) {
    return failure("REAUTHENTICATION_FAILED", "The current password could not be verified.", 401);
  }

  staff.passwordHash = await hashPassword(parsed.data.newPassword);
  await staff.save();
  await Session.updateMany(
    { accountId: staff._id, accountType: "staff", _id: { $ne: auth.session._id }, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
  await AuditLog.create({
    actorId: staff._id,
    actorType: "staff",
    action: "admin.password.changed",
    resourceType: "staff_account",
    resourceId: staff.id,
    reason: "Staff member changed their password after verifying the current password.",
    metadata: { otherSessionsRevoked: true },
  });
  return success({ changed: true, otherSessionsRevoked: true });
}
