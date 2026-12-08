import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { Organization, SosPreference } from "@/server/db/models";
import { entitlementsFor } from "@/server/entitlements";
import { SCOPES } from "@/server/mobile/cases";
import { hasConsent } from "@/server/mobile/consent";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { orgPublicDto } from "@/server/mobile/org";
import { cancelPendingVoiceCallsForOwner } from "@/server/mobile/voice-alerts";
import { voiceCallsConfigured } from "@/server/voice/twilio";

/* eslint-disable @typescript-eslint/no-explicit-any */
const DEFAULTS = { sosCountdownSeconds: 15, autoSosCountdownSeconds: 30, shareLocationWithSos: true, hardwareTriggerEnabled: true, shakeSosEnabled: false, crashDetectionEnabled: false, fallDetectionEnabled: false, autoShareEnabled: false, autoShareRadiusKm: 25, voiceAlertsEnabled: false, customMessage: null as string | null };

const schema = z.object({
  sosCountdownSeconds: z.number().int().min(3).max(30),
  autoSosCountdownSeconds: z.number().int().min(10).max(60),
  shareLocationWithSos: z.boolean(),
  hardwareTriggerEnabled: z.boolean(),
  shakeSosEnabled: z.boolean(),
  crashDetectionEnabled: z.boolean(),
  fallDetectionEnabled: z.boolean(),
  autoShareEnabled: z.boolean(),
  autoShareRadiusKm: z.number().int().min(1).max(100),
  voiceAlertsEnabled: z.boolean(),
  organizations: z.array(z.object({ organizationId: z.string(), scopes: z.array(z.enum(SCOPES)).max(SCOPES.length).default(["identity", "contact", "location"]) })).max(15),
  customMessage: z.string().trim().max(140).nullable(),
}).partial().strict();

async function view(userId: string, vipActive: boolean | undefined) {
  const doc = await SosPreference.findOne({ userId }).lean() as any;
  const ids = (doc?.organizations ?? []).map((o: any) => o.organizationId);
  const orgs = ids.length ? await Organization.find({ _id: { $in: ids } }).select("name orgType category address phone services operatingHours availability status").lean() as any[] : [];
  const byId = new Map(orgs.map((o) => [String(o._id), o]));
  const [autoSos, orgShare, deviceEvents, locationSharing, voiceAlerts] = await Promise.all([hasConsent(userId, "auto-sos"), hasConsent(userId, "organization-auto-share"), hasConsent(userId, "device-events"), hasConsent(userId, "location-sharing"), hasConsent(userId, "voice-emergency-calls")]);
  return {
    ...DEFAULTS,
    ...(doc ? { sosCountdownSeconds: doc.sosCountdownSeconds, autoSosCountdownSeconds: doc.autoSosCountdownSeconds, shareLocationWithSos: doc.shareLocationWithSos, hardwareTriggerEnabled: doc.hardwareTriggerEnabled, shakeSosEnabled: Boolean(doc.shakeSosEnabled), crashDetectionEnabled: doc.crashDetectionEnabled, fallDetectionEnabled: doc.fallDetectionEnabled, autoShareEnabled: doc.autoShareEnabled, autoShareRadiusKm: doc.autoShareRadiusKm, voiceAlertsEnabled: Boolean(doc.voiceAlertsEnabled), customMessage: doc.customMessage ?? null } : {}),
    organizations: (doc?.organizations ?? []).map((o: any) => { const org = byId.get(String(o.organizationId)); return { organizationId: String(o.organizationId), scopes: o.scopes ?? [], name: org?.name ?? null, orgType: org?.orgType ?? null, stillVerified: org?.status === "verified" }; }),
    consents: { autoSos, organizationAutoShare: orgShare, deviceEvents, locationSharing, voiceEmergencyCalls: voiceAlerts },
    voiceCallsConfigured: voiceCallsConfigured(),
    entitlements: entitlementsFor({ vipActive }),
    notice: "Automatic sharing only reaches organizations you chose here. An organization may decline or never see a request; it is not emergency-service dispatch.",
    ...(orgs.length ? { organizationDetails: orgs.map((o) => orgPublicDto(o)) } : {}),
  };
}

/** The person's SOS settings: countdowns, hardware/crash/fall detection, and the organizations pre-approved for automatic SOS sharing. */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  return success(await view(ctx.userId, ctx.user.vipActive), ctx.requestId);
});

export const PUT = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "sos-preferences", limit: 30 } });
  const body = await parseBody(request, schema);
  const ent = entitlementsFor(ctx.user);
  const current = await SosPreference.findOne({ userId: ctx.userId }).lean() as any;

  if ((body.crashDetectionEnabled || body.fallDetectionEnabled) && !(await hasConsent(ctx.userId, "device-events"))) throw new HttpError(403, "CONSENT_REQUIRED", "Record consent to device-events before turning on crash or fall detection.");
  if (body.autoShareEnabled && !(await hasConsent(ctx.userId, "organization-auto-share"))) throw new HttpError(403, "CONSENT_REQUIRED", "Record consent to organization-auto-share before turning on automatic SOS sharing.");
  if (body.voiceAlertsEnabled) {
    if (!(await hasConsent(ctx.userId, "voice-emergency-calls"))) throw new HttpError(403, "CONSENT_REQUIRED", "Record voice emergency-call consent before enabling voice alerts.");
    if (!voiceCallsConfigured()) throw new HttpError(503, "VOICE_PROVIDER_UNAVAILABLE", "Automated voice alerts are not configured.");
  }
  if (body.customMessage && !ent.customSosMessage) throw new HttpError(403, "VIP_REQUIRED", "A custom SOS message is a VIP feature.");

  const update: Record<string, unknown> = { ...body };
  if (body.organizations) {
    const unique = new Map<string, string[]>();
    for (const item of body.organizations) unique.set(objectId(item.organizationId, "Organization"), [...new Set(item.scopes)]);
    if (unique.size > ent.maxAutoShareOrganizations) throw new HttpError(409, "TOO_MANY_ORGANIZATIONS", `Your plan allows ${ent.maxAutoShareOrganizations} organizations for automatic SOS sharing.`);
    const verified = await Organization.find({ _id: { $in: [...unique.keys()] }, status: "verified" }).select("_id").lean() as any[];
    if (verified.length !== unique.size) throw new HttpError(422, "ORGANIZATION_NOT_ALLOWED", "Every organization must exist and be verified.");
    update.organizations = [...unique.entries()].map(([organizationId, scopes]) => ({ organizationId, scopes, addedAt: new Date() }));
  }
  if (body.customMessage === null) update.customMessage = undefined;
  const effectiveAuto = body.autoShareEnabled ?? current?.autoShareEnabled;
  const effectiveOrgs = (update.organizations as unknown[] | undefined) ?? current?.organizations ?? [];
  if (effectiveAuto && !effectiveOrgs.length) throw new HttpError(422, "NO_ORGANIZATIONS", "Choose at least one organization before turning on automatic SOS sharing.");

  await SosPreference.updateOne({ userId: ctx.userId }, { $set: update, $setOnInsert: { userId: ctx.userId } }, { upsert: true });
  if (body.voiceAlertsEnabled === false) await cancelPendingVoiceCallsForOwner(ctx.userId);
  return success(await view(ctx.userId, ctx.user.vipActive), ctx.requestId);
});
