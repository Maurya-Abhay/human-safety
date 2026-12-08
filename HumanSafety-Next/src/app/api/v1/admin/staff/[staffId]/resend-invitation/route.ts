import { NextRequest } from "next/server";
import { isValidObjectId } from "mongoose";
import { requireAdmin } from "@/server/auth/admin";
import { connectDb } from "@/server/db/mongoose";
import { AuditLog, StaffAccount } from "@/server/db/models";
import { success, failure } from "@/lib/http";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";
import { sendStaffInvitation } from "@/server/email/staff-invitation";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ staffId: string }> },
) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const auth = await requireAdmin("staff.write");
  if (!auth || (auth.account as { role?: string }).role !== "Administrator") {
    return failure("FORBIDDEN", "Only an Administrator can resend staff invitations.", 403);
  }

  const { staffId } = await params;
  if (!isValidObjectId(staffId)) return failure("NOT_FOUND", "Staff account not found.", 404);
  const limited = await enforceRateLimit(rateLimitKey(`admin-staff-resend:${staffId}`, String(auth.account._id)), 3);
  if (!limited.success) return failure("RATE_LIMITED", "Too many invitation attempts. Try again later.", 429);

  await connectDb();
  const staff = await StaffAccount.findOne({ _id: staffId, status: "invited", invitationPending: true }).select("name email role").lean();
  if (!staff) return failure("INVITATION_NOT_PENDING", "This staff account has already completed setup or is unavailable.", 409);

  await AuditLog.create({
    actorId: auth.account._id,
    actorType: "staff",
    action: "staff.invitation.resend_requested",
    resourceType: "staff",
    resourceId: String(staff._id),
    reason: "Administrator requested invitation resend",
  });

  try {
    const invitation = await sendStaffInvitation({ staffId: String(staff._id), email: staff.email, name: staff.name });
    await AuditLog.create({
      actorId: auth.account._id,
      actorType: "staff",
      action: "staff.invitation.resent",
      resourceType: "staff",
      resourceId: String(staff._id),
      reason: "Staff invitation email accepted by provider",
      metadata: { role: staff.role, emailId: invitation.emailId, expiresAt: invitation.expiresAt },
    }).catch(() => undefined);
    return success({ invitationSent: true, invitationExpiresAt: invitation.expiresAt.toISOString() });
  } catch (error) {
    await AuditLog.create({ actorId: auth.account._id, actorType: "staff", action: "staff.invitation.resend_failed", resourceType: "staff", resourceId: String(staff._id), reason: "Staff invitation email delivery failed" }).catch(() => undefined);
    console.error("Staff invitation resend failed", error instanceof Error ? error.message : "unknown error");
    return failure("INVITATION_DELIVERY_FAILED", "The invitation could not be delivered. Check email configuration and try again.", 503);
  }
}
