import { NextRequest } from "next/server";
import { success, failure } from "@/lib/http";
import { requireAdmin } from "@/server/auth/admin";
import { connectDb } from "@/server/db/mongoose";
import { AuditLog, Session } from "@/server/db/models";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth || auth.session.accountType !== "staff") return failure("UNAUTHENTICATED", "Sign in to the Admin Console.", 401);
  await connectDb();
  const now = new Date();
  const sessions = await Session.find({
    accountId: auth.account._id,
    accountType: "staff",
    revokedAt: null,
    expiresAt: { $gt: now },
  }).sort({ lastSeenAt: -1, createdAt: -1 }).limit(50).select("lastSeenAt expiresAt userAgent createdAt").lean();
  return success({
    items: sessions.map((session) => ({
      id: String(session._id),
      userAgent: session.userAgent ?? "",
      createdAt: session.createdAt,
      lastSeenAt: session.lastSeenAt ?? session.createdAt,
      expiresAt: session.expiresAt,
      current: String(session._id) === String(auth.session._id),
    })),
  });
}

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const auth = await requireAdmin();
  if (!auth || auth.session.accountType !== "staff") return failure("UNAUTHENTICATED", "Sign in to the Admin Console.", 401);
  const staffId = String(auth.account._id);
  const limit = await enforceRateLimit(rateLimitKey("admin-session-revoke", staffId), 10);
  if (!limit.success) return failure("RATE_LIMITED", "Too many session changes. Try again later.", 429);
  await connectDb();
  const result = await Session.updateMany(
    { accountId: auth.account._id, accountType: "staff", _id: { $ne: auth.session._id }, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
  await AuditLog.create({
    actorId: auth.account._id,
    actorType: "staff",
    action: "admin.sessions.revoked_others",
    resourceType: "staff_account",
    resourceId: staffId,
    reason: "Staff member signed out other active sessions.",
    metadata: { sessionsRevoked: result.modifiedCount },
  });
  return success({ sessionsRevoked: result.modifiedCount });
}
