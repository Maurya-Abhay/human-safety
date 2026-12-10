import { NextRequest } from "next/server";
import { z } from "zod";
import { success, failure } from "@/lib/http";
import { getSession, ADMIN_PENDING_COOKIE, revokeSession } from "@/server/auth/session";
import { connectDb } from "@/server/db/mongoose";
import { AuditLog, Session, StaffAccount } from "@/server/db/models";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";

const schema = z.object({
  currentPassword: z.string().min(12).max(128),
  newPassword: z.string().min(12).max(128),
  confirmPassword: z.string().min(12).max(128),
}).refine((value) => value.newPassword === value.confirmPassword, {
  path: ["confirmPassword"],
  message: "Password entries do not match.",
}).refine((value) => value.newPassword !== value.currentPassword, {
  path: ["newPassword"],
  message: "Choose a password different from the temporary password.",
});

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const auth = await getSession(ADMIN_PENDING_COOKIE);
  if (!auth || auth.session.accountType !== "staff" || !(auth.account as { mustChangePassword?: boolean }).mustChangePassword) {
    return failure("PASSWORD_CHANGE_NOT_REQUIRED", "This temporary-password session is invalid or has expired.", 401);
  }
  const staffId = String(auth.account._id);
  const limited = await enforceRateLimit(rateLimitKey("admin-first-password-change", staffId), 5, 3600);
  if (!limited.success) return failure("RATE_LIMITED", "Too many password changes. Try again later.", 429);

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "Enter matching new passwords of at least 12 characters.", 422, parsed.error.issues);

  await connectDb();
  const staff = await StaffAccount.findOne({ _id: staffId, status: "active", mustChangePassword: true }).select("+passwordHash");
  if (!staff || !(await verifyPassword(parsed.data.currentPassword, staff.passwordHash))) {
    return failure("REAUTHENTICATION_FAILED", "The temporary password could not be verified.", 401);
  }
  const updated = await StaffAccount.findOneAndUpdate(
    { _id: staff._id, status: "active", mustChangePassword: true, passwordHash: staff.passwordHash },
    { $set: { passwordHash: await hashPassword(parsed.data.newPassword), mustChangePassword: false } },
    { new: true },
  );
  if (!updated) return failure("PASSWORD_CHANGE_NOT_REQUIRED", "This temporary-password session is no longer valid.", 409);

  await Session.updateMany(
    { accountId: updated._id, accountType: "staff", revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
  await AuditLog.create({
    actorId: updated._id,
    actorType: "staff",
    action: "staff.first_password.changed",
    resourceType: "staff_account",
    resourceId: updated.id,
    reason: "Staff member replaced their administrator-issued temporary password.",
    metadata: { forcedFirstSignInChange: true },
  });
  await revokeSession(ADMIN_PENDING_COOKIE);
  return success({ changed: true, signInAgain: true });
}
