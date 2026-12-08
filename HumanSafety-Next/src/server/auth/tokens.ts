import "server-only";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { z } from "zod";
import { HttpError } from "@/lib/errors";
import { hashToken, SESSION_MAX_AGE_MS } from "@/server/auth/session";
import { Device, RefreshToken, Session, User } from "@/server/db/models";
import { decryptSecret, encryptSecret } from "@/server/security/mfa";

export const ACCESS_TTL_SECONDS = 15 * 60;
export const REFRESH_TTL_SECONDS = SESSION_MAX_AGE_MS / 1000;
export const REFRESH_GRACE_MS = 10_000;

export type DeviceInput = { installationId: string; platform: "ios" | "android" | "web"; label?: string; appVersion?: string; osVersion?: string };
export type TokenPair = { accessToken: string; tokenType: "Bearer"; expiresInSeconds: number; refreshToken: string; refreshExpiresInSeconds: number };

export const refreshHash = (token: string) => hashToken(`refresh:${token}`);
export const pushTokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

export function resolveSessionExpiresAt(tokenCreatedAt: Date, familyExpiresAt?: Date | null) {
  return familyExpiresAt ?? new Date(tokenCreatedAt.getTime() + SESSION_MAX_AGE_MS);
}

/** Creates or refreshes the device row for this installation. A fresh sign-in clears an earlier revocation. */
export async function registerDevice(userId: string, input: DeviceInput) {
  return Device.findOneAndUpdate(
    { userId, installationId: input.installationId },
    { $set: { platform: input.platform, label: input.label, appVersion: input.appVersion, osVersion: input.osVersion, lastSeenAt: new Date(), revokedAt: null } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}

/** Issues a short-lived access session plus a rotating, hashed, single-use refresh token. */
export async function issueTokens(userId: string, deviceId: string, familyId: string = randomUUID(), familyExpiresAt?: Date): Promise<TokenPair> {
  const now = Date.now();
  const absoluteExpiry = familyExpiresAt ?? new Date(now + SESSION_MAX_AGE_MS);
  if (absoluteExpiry.getTime() <= now) throw new HttpError(401, "SESSION_MAX_AGE_EXCEEDED", "This session reached its maximum lifetime. Sign in again.");
  const accessExpiresAt = new Date(Math.min(now + ACCESS_TTL_SECONDS * 1000, absoluteExpiry.getTime()));
  const refreshExpiresAt = new Date(Math.min(now + REFRESH_TTL_SECONDS * 1000, absoluteExpiry.getTime()));
  const accessToken = randomBytes(32).toString("base64url");
  const refreshToken = randomBytes(48).toString("base64url");
  const session = await Session.create({
    tokenHash: hashToken(accessToken), accountId: userId, accountType: "user", deviceId,
    expiresAt: accessExpiresAt,
  });
  await RefreshToken.create({
    tokenHash: refreshHash(refreshToken), familyId, userId, deviceId, sessionId: session._id,
    familyExpiresAt: absoluteExpiry,
    expiresAt: refreshExpiresAt,
  });
  return {
    accessToken,
    tokenType: "Bearer",
    expiresInSeconds: Math.floor((accessExpiresAt.getTime() - now) / 1000),
    refreshToken,
    refreshExpiresInSeconds: Math.floor((refreshExpiresAt.getTime() - now) / 1000),
  };
}

export async function revokeDevice(userId: string, deviceId: string) {
  const now = new Date();
  await Promise.all([
    Session.updateMany({ accountId: userId, accountType: "user", deviceId, revokedAt: null }, { $set: { revokedAt: now } }),
    RefreshToken.updateMany({ userId, deviceId, revokedAt: null }, { $set: { revokedAt: now }, $unset: { rotationResultEncrypted: "" } }),
    Device.updateOne({ _id: deviceId, userId }, { $set: { revokedAt: now, pushProvider: "none" }, $unset: { pushTokenEncrypted: "", pushTokenHash: "" } }),
  ]);
}

export async function revokeAllDevices(userId: string) {
  const now = new Date();
  await Promise.all([
    Session.updateMany({ accountId: userId, accountType: "user", revokedAt: null }, { $set: { revokedAt: now } }),
    RefreshToken.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: now }, $unset: { rotationResultEncrypted: "" } }),
    Device.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: now, pushProvider: "none" }, $unset: { pushTokenEncrypted: "", pushTokenHash: "" } }),
  ]);
}

export type RotationResult = { userId: string; tokens: TokenPair; reuseDetectedFor?: undefined } | { reuseDetectedFor: { userId: string; deviceId: string } };
const tokenPairSchema = z.object({
  accessToken: z.string(),
  tokenType: z.literal("Bearer"),
  expiresInSeconds: z.number(),
  refreshToken: z.string(),
  refreshExpiresInSeconds: z.number(),
});

function cachedRotationResult(encrypted: string): TokenPair {
  return tokenPairSchema.parse(JSON.parse(decryptSecret(encrypted)));
}

function withinRefreshGrace(usedAt: Date | null, graceExpiresAt: Date | null | undefined, now: number) {
  return Boolean(usedAt && graceExpiresAt && usedAt.getTime() <= now && graceExpiresAt.getTime() > now);
}

/**
 * Exchanges a refresh token for a new pair. Each refresh token works once; presenting an already-used
 * token means it was copied, so the whole device family is revoked.
 */
export async function rotateRefreshToken(token: string): Promise<RotationResult> {
  const record = await RefreshToken.findOne({ tokenHash: refreshHash(token) }).select("+rotationResultEncrypted").lean() as
    { _id: unknown; familyId: string; userId: unknown; deviceId: unknown; sessionId: unknown; familyExpiresAt?: Date; expiresAt: Date; createdAt: Date; usedAt: Date | null; graceExpiresAt?: Date | null; rotationResultEncrypted?: string; revokedAt: Date | null } | null;
  if (!record) throw new HttpError(401, "INVALID_REFRESH_TOKEN", "The refresh token is invalid. Sign in again.");
  const userId = String(record.userId);
  const deviceId = String(record.deviceId);

  const replay = async (): Promise<RotationResult> => {
    await revokeDevice(userId, deviceId);
    return { reuseDetectedFor: { userId, deviceId } };
  };
  const retryResult = (usedAt: Date | null, graceExpiresAt?: Date | null, rotationResultEncrypted?: string) => {
    if (!record.revokedAt && withinRefreshGrace(usedAt, graceExpiresAt, Date.now()) && rotationResultEncrypted) {
      return { userId, tokens: cachedRotationResult(rotationResultEncrypted) } as const;
    }
    return null;
  };
  if (record.usedAt || record.revokedAt) return retryResult(record.usedAt, record.graceExpiresAt, record.rotationResultEncrypted) ?? replay();
  const familyExpiresAt = resolveSessionExpiresAt(record.createdAt, record.familyExpiresAt);
  if (record.expiresAt.getTime() <= Date.now() || familyExpiresAt.getTime() <= Date.now()) {
    throw new HttpError(401, "REFRESH_TOKEN_EXPIRED", "The session expired. Sign in again.");
  }

  const [device, user] = await Promise.all([
    Device.findOne({ _id: deviceId, userId, revokedAt: null }).select("_id").lean(),
    User.findOne({ _id: userId, status: "active" }).select("_id").lean(),
  ]);
  if (!device || !user) {
    await revokeDevice(userId, deviceId);
    throw new HttpError(401, "SESSION_REVOKED", "This session is no longer valid. Sign in again.");
  }
  const tokens = await issueTokens(userId, deviceId, record.familyId, familyExpiresAt);
  const now = new Date();
  const graceExpiresAt = new Date(now.getTime() + REFRESH_GRACE_MS);
  const claimed = await RefreshToken.findOneAndUpdate(
    { _id: record._id, usedAt: null, revokedAt: null },
    { $set: { usedAt: now, graceExpiresAt, rotationResultEncrypted: encryptSecret(JSON.stringify(tokens)) } },
  );
  if (!claimed) {
    await Promise.all([
      Session.updateOne({ tokenHash: hashToken(tokens.accessToken) }, { $set: { revokedAt: new Date() } }),
      RefreshToken.updateOne({ tokenHash: refreshHash(tokens.refreshToken) }, { $set: { revokedAt: new Date() } }),
    ]);
    const updated = await RefreshToken.findById(record._id).select("+rotationResultEncrypted").lean() as
      { usedAt: Date | null; graceExpiresAt?: Date | null; rotationResultEncrypted?: string; revokedAt: Date | null } | null;
    if (updated && !updated.revokedAt) {
      const retry = retryResult(updated.usedAt, updated.graceExpiresAt, updated.rotationResultEncrypted);
      if (retry) return retry;
    }
    return replay();
  }
  if (record.sessionId) await Session.updateOne({ _id: record.sessionId }, { $set: { revokedAt: new Date() } });
  await Device.updateOne({ _id: deviceId }, { $set: { lastSeenAt: new Date() } });
  return { userId, tokens };
}
