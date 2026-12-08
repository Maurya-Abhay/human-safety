import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { fingerprint } from "@/server/security/fingerprint";
import { AuditLog, ConsentRecord, FamilyJourney, FamilyLocationShare, FamilyMember, FamilySafePlace, SosPreference } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { consentTypes } from "@/server/mobile/consent";
import { parseBody, route } from "@/server/mobile/http";
import { cancelPendingVoiceCallsForOwner } from "@/server/mobile/voice-alerts";
import { auditPeerSupportConsentWithdrawal, disablePeerSupport } from "@/server/mobile/peer-support";

const schema = z.object({ type: z.enum(consentTypes), version: z.string().trim().min(1).max(40), granted: z.boolean() });

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Current state per consent type plus the full append-only history. */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const records = await ConsentRecord.find({ userId: ctx.userId }).sort({ createdAt: -1, _id: -1 }).limit(200).select("type version granted createdAt").lean() as any[];
  const current: Record<string, { granted: boolean; version: string; at: string }> = {};
  for (const record of records) if (!current[record.type]) current[record.type] = { granted: record.granted, version: record.version, at: record.createdAt.toISOString() };
  return success({ types: consentTypes, current, history: records.map((r) => ({ id: String(r._id), type: r.type, version: r.version, granted: r.granted, at: r.createdAt.toISOString() })) }, ctx.requestId);
});

/** Appends a consent decision. Entries are never edited or deleted, so withdrawal is a new `granted: false` row. */
export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const body = await parseBody(request, schema);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const record = await ConsentRecord.create({ userId: ctx.userId, ...body, deviceId: ctx.deviceId, ipHash: fingerprint(ip) });
  if (body.type === "family-location-sharing" && !body.granted) {
    const now = new Date();
    const stopped = await FamilyLocationShare.updateMany(
      { ownerId: ctx.userId, state: { $in: ["active", "paused"] } },
      { $set: { state: "stopped", revokedAt: now }, $unset: { latestPoint: "" } },
    );
    await FamilySafePlace.updateMany(
      { ownerId: ctx.userId, state: "active" },
      { $set: { state: "removed" }, $unset: { lat: "", lng: "", radiusMeters: "", name: "", category: "", recipientIds: "" } },
    );
    await FamilyJourney.updateMany(
      { ownerId: ctx.userId, state: "active" },
      { $set: { state: "cancelled", completedAt: now }, $unset: { latestPoint: "" } },
    );
    if (stopped.modifiedCount > 0) {
      await AuditLog.create({
        actorId: ctx.userId,
        actorType: "user",
        action: "family.location_share.consent_withdrawn",
        resourceType: "family_location_share",
        requestId: ctx.requestId,
        metadata: { stoppedShares: stopped.modifiedCount },
      });
    }
  }
  if (body.type === "family-emergency-alerts" && !body.granted) {
    await FamilyMember.updateMany(
      { userId: ctx.userId, state: "active" },
      { $set: { "familyAlertPreferences.sos": false, "familyAlertPreferences.checkIns": false } },
    );
  }
  if (body.type === "voice-emergency-calls" && !body.granted) {
    await SosPreference.updateOne({ userId: ctx.userId }, { $set: { voiceAlertsEnabled: false } });
    const cancelled = await cancelPendingVoiceCallsForOwner(ctx.userId);
    if (cancelled) {
      await AuditLog.create({
        actorId: ctx.userId,
        actorType: "user",
        action: "voice_alerts.pending_calls_cancelled",
        resourceType: "emergency",
        requestId: ctx.requestId,
        metadata: { cancelledCalls: cancelled },
      });
    }
  }
  if ((body.type === "peer-support" || body.type === "peer-support-location") && !body.granted) {
    await disablePeerSupport(ctx.userId, body.type === "peer-support");
    await auditPeerSupportConsentWithdrawal(ctx.userId, ctx.requestId);
  }
  return success({ id: String(record._id), type: body.type, granted: body.granted }, ctx.requestId);
});
