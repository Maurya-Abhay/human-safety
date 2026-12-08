import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, EmergencyDetail } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { hasConsent } from "@/server/mobile/consent";
import { parseBody, route } from "@/server/mobile/http";
import { decryptSecret, encryptSecret } from "@/server/security/mfa";

const list = z.array(z.string().trim().min(1).max(80)).max(20).default([]);
const schema = z.object({
  bloodGroup: z.enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "unknown"]).default("unknown"),
  allergies: list,
  conditions: list,
  medications: list,
  notes: z.string().trim().max(500).optional(),
  shareWithOrganizations: z.boolean().default(false),
});

const empty = { bloodGroup: "unknown", allergies: [], conditions: [], medications: [], notes: "", shareWithOrganizations: false };

/** Optional, minimised emergency details. Stored encrypted; shared with an organization only per request and only with consent. */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const doc = await EmergencyDetail.findOne({ userId: ctx.userId }).select("+payloadEncrypted shareWithOrganizations").lean() as { payloadEncrypted: string; shareWithOrganizations: boolean } | null;
  if (!doc) return success(empty, ctx.requestId);
  let payload: Record<string, unknown> = {};
  try { payload = JSON.parse(decryptSecret(doc.payloadEncrypted)); } catch { throw new HttpError(500, "DETAILS_UNREADABLE", "Saved details could not be read. Please re-enter them."); }
  return success({ ...empty, ...payload, shareWithOrganizations: doc.shareWithOrganizations }, ctx.requestId);
});

export const PUT = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const { shareWithOrganizations, ...details } = await parseBody(request, schema);
  if (shareWithOrganizations && !(await hasConsent(ctx.userId, "medical-details-sharing"))) {
    throw new HttpError(403, "CONSENT_REQUIRED", "Record consent to medical-details-sharing before allowing organizations to see these details.");
  }
  await EmergencyDetail.updateOne({ userId: ctx.userId }, { $set: { payloadEncrypted: encryptSecret(JSON.stringify(details)), shareWithOrganizations } }, { upsert: true });
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "profile.emergency_details.updated", resourceType: "emergency-detail", resourceId: ctx.userId, requestId: ctx.requestId });
  return success({ saved: true }, ctx.requestId);
});

export const DELETE = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  await EmergencyDetail.deleteOne({ userId: ctx.userId });
  return success({ deleted: true }, ctx.requestId);
});
