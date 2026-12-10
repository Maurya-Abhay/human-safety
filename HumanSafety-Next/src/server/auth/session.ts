import "server-only";
import { cookies, headers } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { connectDb } from "@/server/db/mongoose";
import { Session, StaffAccount, User } from "@/server/db/models";
import { env } from "@/lib/env";

export const ADMIN_COOKIE = "hs_admin_session";
export const ADMIN_PENDING_COOKIE = "hs_admin_pending_session";
export const USER_COOKIE = "hs_session";
export const SESSION_MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;
const STAFF_ACTIVITY_WRITE_INTERVAL_MS = 60 * 1000;

export function hashToken(token: string) {
  const secret = env.SESSION_SECRET ?? (process.env.NODE_ENV === "production" ? "" : "local-development-session-secret-change-before-deploy");
  if (secret.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters.");
  return createHash("sha256").update(`${secret}:${token}`).digest("hex");
}

export async function createSession(accountId: string, accountType: "user" | "staff", cookieName: string) {
  await connectDb();
  const token = randomBytes(32).toString("base64url");
  const lifetimeMs = cookieName === ADMIN_PENDING_COOKIE
    ? 5 * 60 * 1000
    : SESSION_MAX_AGE_MS;
  const expiresAt = new Date(Date.now() + lifetimeMs);
  const requestHeaders = await headers();
  await Session.create({
    tokenHash: hashToken(token),
    accountId,
    accountType,
    lastSeenAt: accountType === "staff" ? new Date() : undefined,
    expiresAt,
    userAgent: requestHeaders.get("user-agent")?.slice(0, 512),
  });
  const cookieStore = await cookies();
  cookieStore.set(cookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
  return token;
}

/** Reads the session token from the cookie (or, for user sessions, the Bearer header) without touching the database. */
async function readSessionToken(cookieName: string) {
  const cookieStore = await cookies();
  let token = cookieStore.get(cookieName)?.value;
  if (!token && cookieName === USER_COOKIE) {
    const requestHeaders = await headers();
    const authorization = requestHeaders.get("authorization");
    if (authorization?.toLowerCase().startsWith("bearer ")) token = authorization.slice(7).trim();
  }
  return token || undefined;
}

/** Cheap pre-check so anonymous requests are rejected before any database work (no connection, no query). */
export async function hasSessionCredential(cookieName: string) {
  return Boolean(await readSessionToken(cookieName));
}

export async function getSession(cookieName: string) {
  const token = await readSessionToken(cookieName);
  if (!token) return null;
  await connectDb();
  const session = await Session.findOne({
    tokenHash: hashToken(token),
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  }).lean();
  if (!session) return null;
  if (session.accountType === "staff") {
    const now = new Date();
    const lastSeen = (session.lastSeenAt ?? session.createdAt) as Date;
    // Keep session activity visible without writing on every admin request.
    if (now.getTime() - lastSeen.getTime() >= STAFF_ACTIVITY_WRITE_INTERVAL_MS) {
      const activity = await Session.updateOne(
        { _id: session._id, revokedAt: null, expiresAt: { $gt: now } },
        { $set: { lastSeenAt: now } },
      );
      if (activity.matchedCount !== 1) return null;
    }
  }
  const account = session.accountType === "staff"
    ? await StaffAccount.findById(session.accountId).lean()
    : await User.findById(session.accountId).lean();
  if (!account || ("status" in account && account.status !== "active")) return null;
  if (session.accountType === "staff" && cookieName === ADMIN_COOKIE && "mustChangePassword" in account && account.mustChangePassword) return null;
  return { session, account };
}

export async function revokeSession(cookieName: string) {
  await connectDb();
  const cookieStore = await cookies();
  let token = cookieStore.get(cookieName)?.value;
  if (!token && cookieName === USER_COOKIE) {
    const requestHeaders = await headers();
    const authorization = requestHeaders.get("authorization");
    if (authorization?.toLowerCase().startsWith("bearer ")) token = authorization.slice(7).trim();
  }
  if (token) await Session.updateOne({ tokenHash: hashToken(token) }, { $set: { revokedAt: new Date() } });
  cookieStore.delete(cookieName);
}
