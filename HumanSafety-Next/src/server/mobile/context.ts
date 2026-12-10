import "server-only";
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { HttpError } from "@/lib/errors";
import { getSession, hasSessionCredential, USER_COOKIE } from "@/server/auth/session";
import { enforceRateLimit, validateOrigin } from "@/server/security/request";
import { connectDb } from "@/server/db/mongoose";

export type UserContext = {
  userId: string;
  user: { _id: unknown; displayName: string; phone: string; email?: string; vipActive?: boolean };
  sessionId: string;
  deviceId: string | null;
  requestId: string;
};

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Authenticates a mobile client (Bearer access token) or cookie session.
 * Cookie-authenticated mutations must pass the Origin check; every write is rate limited per user.
 */
export async function userContext(request: NextRequest, options: { rate?: { key: string; limit: number } } = {}): Promise<UserContext> {
  const requestId = `req_${randomUUID()}`;
  const mutating = MUTATING.has(request.method);
  if (mutating && !validateOrigin(request)) throw new HttpError(403, "ORIGIN_NOT_ALLOWED", "The request origin is not allowed.");
  // Anonymous requests are refused before any database work, so floods without a token cost nothing.
  if (!(await hasSessionCredential(USER_COOKIE))) throw new HttpError(401, "UNAUTHENTICATED", "Authentication required.");
  await connectDb();
  const auth = await getSession(USER_COOKIE);
  if (!auth || auth.session.accountType !== "user") throw new HttpError(401, "UNAUTHENTICATED", "Authentication required.");
  const userId = String(auth.account._id);
  const limitKey = options.rate ? `${options.rate.key}:${userId}` : mutating ? `user-write:${userId}` : null;
  if (limitKey) {
    const limit = await enforceRateLimit(limitKey, options.rate?.limit ?? 120);
    if (!limit.success) throw new HttpError(429, "RATE_LIMITED", "Too many requests. Please slow down and try again shortly.");
  }
  return {
    userId,
    user: auth.account as UserContext["user"],
    sessionId: String(auth.session._id),
    deviceId: auth.session.deviceId ? String(auth.session.deviceId) : null,
    requestId,
  };
}
