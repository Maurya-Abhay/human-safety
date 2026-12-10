import { isValidObjectId } from "mongoose";
import { NextRequest } from "next/server";
import { z } from "zod";
import { success, failure } from "@/lib/http";
import { requireAdmin } from "@/server/auth/admin";
import { connectDb } from "@/server/db/mongoose";
import { AuditLog, Session, StaffAccount } from "@/server/db/models";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";

type RouteContext = { params: Promise<{ staffId: string }> };

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const auth = await requireAdmin("staff.read");
  if (!auth || (auth.account as { role?: string }).role !== "Administrator") {
    return failure("FORBIDDEN", "Only an Administrator can view staff details.", 403);
  }
  const { staffId } = await params;
  if (!isValidObjectId(staffId)) return failure("NOT_FOUND", "Staff account not found.", 404);
  await connectDb();
  const staff = await StaffAccount.findById(staffId)
    .select("name email role permissions status mfaRequired mfaEnabled invitationPending createdAt")
    .lean();
  if (!staff) return failure("NOT_FOUND", "Staff account not found.", 404);
  const now = new Date();
  const activeSessions = await Session.countDocuments({
    accountId: staff._id,
    accountType: "staff",
    revokedAt: null,
    expiresAt: { $gt: now },
  });
  return success({
    id: String(staff._id),
    name: staff.name,
    email: staff.email,
    role: staff.role,
    permissions: staff.permissions ?? [],
    status: staff.status,
    mfaRequired: Boolean(staff.mfaRequired),
    mfaEnabled: Boolean(staff.mfaEnabled),
    invitationPending: Boolean(staff.invitationPending),
    createdAt: staff.createdAt,
    activeSessions,
    isSelf: String(auth.account._id) === String(staff._id),
  });
}

const updateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  status: z.enum(["invited", "active", "suspended"]),
  reason: z.string().trim().min(5).max(500),
});

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const auth = await requireAdmin("staff.write");
  if (!auth || (auth.account as { role?: string }).role !== "Administrator") {
    return failure("FORBIDDEN", "Only an Administrator can update staff details.", 403);
  }
  const { staffId } = await params;
  if (!isValidObjectId(staffId)) return failure("NOT_FOUND", "Staff account not found.", 404);
  if (String(auth.account._id) === staffId) return failure("SELF_CHANGE_NOT_ALLOWED", "Use My profile to edit your own account.", 409);

  const limit = await enforceRateLimit(rateLimitKey("admin-staff-profile", String(auth.account._id)), 20);
  if (!limit.success) return failure("RATE_LIMITED", "Too many staff changes. Try again later.", 429);
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "Enter a valid staff name, status and reason.", 422, parsed.error.issues);

  await connectDb();
  const staff = await StaffAccount.findById(staffId);
  if (!staff) return failure("NOT_FOUND", "Staff account not found.", 404);
  if (staff.status === "invited" && parsed.data.status !== "invited") return failure("INVITATION_PENDING", "Complete the staff invitation before changing its status.", 409);
  if (staff.role === "Administrator" && staff.status === "active" && parsed.data.status !== "active") {
    const activeAdmins = await StaffAccount.countDocuments({ role: "Administrator", status: "active" });
    if (activeAdmins <= 1) return failure("LAST_ADMIN_REQUIRED", "At least one active Administrator must remain.", 409);
  }

  const previous = { name: staff.name, status: staff.status };
  staff.name = parsed.data.name;
  staff.status = parsed.data.status;
  await staff.save();
  if (previous.status !== staff.status && staff.status === "suspended") {
    await Session.updateMany(
      { accountId: staff._id, accountType: "staff", revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  }
  await AuditLog.create({
    actorId: auth.account._id,
    actorType: "staff",
    action: previous.status === staff.status ? "staff.profile.updated" : `staff.${staff.status}`,
    resourceType: "staff",
    resourceId: staff.id,
    reason: parsed.data.reason,
    metadata: { previous, name: staff.name, status: staff.status },
  });
  return success({ id: staff.id, name: staff.name, status: staff.status });
}
