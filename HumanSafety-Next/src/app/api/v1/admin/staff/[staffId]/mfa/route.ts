import { isValidObjectId } from "mongoose";
import { NextRequest } from "next/server";
import { z } from "zod";
import { success, failure } from "@/lib/http";
import { requireAdmin } from "@/server/auth/admin";
import { connectDb } from "@/server/db/mongoose";
import { AuditLog, Session, StaffAccount } from "@/server/db/models";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";

export async function POST(request: NextRequest, { params }: { params: Promise<{ staffId: string }> }) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const auth = await requireAdmin("staff.write");
  if (!auth || (auth.account as { role?: string }).role !== "Administrator") {
    return failure("FORBIDDEN", "Only an Administrator can manage staff MFA.", 403);
  }
  const { staffId } = await params;
  if (!isValidObjectId(staffId)) return failure("NOT_FOUND", "Staff account not found.", 404);
  if (String(auth.account._id) === staffId) return failure("SELF_CHANGE_NOT_ALLOWED", "Manage your own MFA from My profile & security.", 409);
  const limited = await enforceRateLimit(rateLimitKey("admin-staff-mfa", String(auth.account._id)), 10);
  if (!limited.success) return failure("RATE_LIMITED", "Too many MFA changes. Try again later.", 429);
  const parsed = z.object({ enabled: z.boolean() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "Choose whether MFA should be enabled.", 422, parsed.error.issues);

  await connectDb();
  const staff = await StaffAccount.findById(staffId).select("+mfaSecretEncrypted +recoveryCodeHashes");
  if (!staff) return failure("NOT_FOUND", "Staff account not found.", 404);
  if (staff.status !== "active") return failure("ACCOUNT_UNAVAILABLE", "MFA can only be changed for an active account.", 409);
  const enabled = parsed.data.enabled;
  staff.mfaRequired = enabled;
  staff.mfaEnabled = enabled && staff.mfaEnabled;
  if (!enabled) {
    staff.mfaSecretEncrypted = undefined;
    staff.recoveryCodeHashes = [];
  }
  await staff.save();
  await Session.updateMany(
    { accountId: staff._id, accountType: "staff", revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
  await AuditLog.create({
    actorId: auth.account._id,
    actorType: "staff",
    action: enabled ? "staff.mfa.required" : "staff.mfa.disabled",
    resourceType: "staff",
    resourceId: staff.id,
    reason: enabled ? "Administrator enabled MFA from staff details." : "Administrator disabled MFA from staff details.",
    metadata: { mfaRequired: staff.mfaRequired, mfaEnabled: staff.mfaEnabled, sessionsRevoked: true },
  });
  return success({ id: staff.id, mfaRequired: staff.mfaRequired, mfaEnabled: staff.mfaEnabled, sessionsRevoked: true });
}
