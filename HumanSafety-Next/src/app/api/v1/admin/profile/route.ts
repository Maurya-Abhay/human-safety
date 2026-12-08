import { NextRequest } from "next/server";
import { z } from "zod";
import { success, failure } from "@/lib/http";
import { requireAdmin } from "@/server/auth/admin";
import { connectDb } from "@/server/db/mongoose";
import { AuditLog, Session, StaffAccount } from "@/server/db/models";
import { verifyPassword } from "@/server/auth/password";
import { enforceRateLimit, validateOrigin } from "@/server/security/request";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth || auth.session.accountType !== "staff") {
    return failure("UNAUTHENTICATED", "Sign in to the Admin Console.", 401);
  }

  await connectDb();
  const staffId = String(auth.account._id);
  const staff = await StaffAccount.findById(staffId)
    .select("name email role status mfaRequired mfaEnabled createdAt updatedAt")
    .lean();
  if (!staff || staff.status !== "active") {
    return failure("ACCOUNT_UNAVAILABLE", "The staff account is unavailable.", 403);
  }

  const activeSessions = await Session.countDocuments({
    accountId: staff._id,
    accountType: "staff",
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });

  return success({
    id: String(staff._id),
    name: staff.name,
    email: staff.email,
    role: staff.role,
    status: staff.status,
    mfaEnabled: Boolean(staff.mfaEnabled),
    mfaRequired: Boolean(staff.mfaRequired),
    activeSessions,
    createdAt: staff.createdAt,
    updatedAt: staff.updatedAt,
  });
}

const updateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  currentPassword: z.string().min(8).max(128),
});

export async function PATCH(request: NextRequest) {
  if (!validateOrigin(request)) {
    return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  }

  const auth = await requireAdmin();
  if (!auth || auth.session.accountType !== "staff") {
    return failure("UNAUTHENTICATED", "Sign in to the Admin Console.", 401);
  }

  const staffId = String(auth.account._id);
  const limit = await enforceRateLimit(`admin-profile:${staffId}`, 8);
  if (!limit.success) {
    return failure("RATE_LIMITED", "Too many profile changes. Try again later.", 429);
  }

  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return failure("VALIDATION_ERROR", "Enter a valid name and current password.", 422, parsed.error.issues);
  }

  await connectDb();
  const staff = await StaffAccount.findById(staffId).select("+passwordHash name email role status");
  if (!staff || staff.status !== "active" || !(await verifyPassword(parsed.data.currentPassword, staff.passwordHash))) {
    return failure("REAUTHENTICATION_FAILED", "The current password could not be verified.", 401);
  }

  const nextName = parsed.data.name.trim();
  const changed = staff.name !== nextName;
  if (changed) {
    staff.name = nextName;
    await staff.save();
    await AuditLog.create({
      actorId: staff._id,
      actorType: "staff",
      action: "admin.profile.updated",
      resourceType: "staff_account",
      resourceId: staff.id,
      reason: "Staff member updated their own display name.",
      metadata: { changedFields: ["name"] },
    });
  }

  return success({ id: staff.id, name: staff.name, email: staff.email, changed });
}
