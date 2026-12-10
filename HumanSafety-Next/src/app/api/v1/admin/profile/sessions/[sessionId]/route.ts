import { isValidObjectId } from "mongoose";
import { NextRequest } from "next/server";
import { success, failure } from "@/lib/http";
import { requireAdmin } from "@/server/auth/admin";
import { connectDb } from "@/server/db/mongoose";
import { AuditLog, Session } from "@/server/db/models";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const auth = await requireAdmin();
  if (!auth || auth.session.accountType !== "staff") return failure("UNAUTHENTICATED", "Sign in to the Admin Console.", 401);
  const { sessionId } = await params;
  if (!isValidObjectId(sessionId)) return failure("NOT_FOUND", "Session not found.", 404);
  if (String(auth.session._id) === sessionId) return failure("CURRENT_SESSION", "Use Sign out to end this session.", 409);
  const staffId = String(auth.account._id);
  const limit = await enforceRateLimit(rateLimitKey("admin-session-revoke", staffId), 10);
  if (!limit.success) return failure("RATE_LIMITED", "Too many session changes. Try again later.", 429);
  await connectDb();
  const session = await Session.findOneAndUpdate(
    { _id: sessionId, accountId: auth.account._id, accountType: "staff", revokedAt: null },
    { $set: { revokedAt: new Date() } },
    { new: true },
  ).select("_id");
  if (!session) return failure("NOT_FOUND", "Active session not found.", 404);
  await AuditLog.create({
    actorId: auth.account._id,
    actorType: "staff",
    action: "admin.session.revoked",
    resourceType: "staff_session",
    resourceId: sessionId,
    reason: "Staff member signed out a specific session.",
  });
  return success({ id: sessionId, revoked: true });
}
