import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/server/auth/admin";
import { permissions, roleTemplates } from "@/server/authorization/permissions";
import { connectDb } from "@/server/db/mongoose";
import { AuditLog, Session, StaffAccount } from "@/server/db/models";
import { success, failure } from "@/lib/http";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";

const schema = z.object({
  role: z.enum(roleTemplates),
  permissions: z.array(z.enum(permissions)).max(permissions.length),
  reason: z.string().trim().min(5).max(500),
});

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ staffId: string }> },
) {
  if (!validateOrigin(request)) {
    return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  }
  const actor = await requireAdmin("staff.write");
  if (!actor || (actor.account as { role?: string }).role !== "Administrator") {
    return failure("FORBIDDEN", "Only an Administrator can change staff access.", 403);
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return failure("VALIDATION_ERROR", "Staff role or permissions are invalid.", 422, parsed.error.issues);
  }

  const { staffId } = await params;
  if (String(actor.account._id) === staffId) {
    return failure("SELF_CHANGE_NOT_ALLOWED", "You cannot change your own role or permissions.", 409);
  }
  const limited = await enforceRateLimit(rateLimitKey("admin-staff-access", String(actor.account._id)), 20);
  if (!limited.success) return failure("RATE_LIMITED", "Too many staff access changes. Try again later.", 429);
  await connectDb();
  const staff = await StaffAccount.findById(staffId);
  if (!staff) return failure("NOT_FOUND", "Staff account not found.", 404);

  const isChangingLastAdmin =
    staff.role === "Administrator" &&
    (parsed.data.role !== "Administrator" || staff.status !== "active");
  if (isChangingLastAdmin) {
    const activeAdmins = await StaffAccount.countDocuments({ role: "Administrator", status: "active" });
    if (activeAdmins <= 1) {
      return failure("LAST_ADMIN_REQUIRED", "At least one active Administrator must remain.", 409);
    }
  }

  const previous = { role: staff.role, permissions: staff.permissions };
  staff.role = parsed.data.role;
  staff.permissions = parsed.data.permissions;
  await staff.save();

  await Session.updateMany(
    { accountId: staff._id, accountType: "staff", revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
  await AuditLog.create({
    actorId: actor.account._id,
    actorType: "staff",
    action: "staff.permissions.changed",
    resourceType: "staff",
    resourceId: staff.id,
    reason: parsed.data.reason,
    metadata: {
      previous,
      role: staff.role,
      permissions: staff.permissions,
    },
  });

  return success({
    id: staff.id,
    role: staff.role,
    permissions: staff.permissions,
    sessionsRevoked: true,
  });
}
