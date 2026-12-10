import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, PeerSupportProfile } from "@/server/db/models";
import { hasConsent } from "@/server/mobile/consent";
import { userContext } from "@/server/mobile/context";
import { parseBody, route } from "@/server/mobile/http";
import { PEER_SUPPORT_TOPICS, coarseMatchPoint, requirePeerSupportConsents } from "@/server/mobile/peer-support";

const pointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

const schema = z.object({
  available: z.boolean(),
  adultAttestation: z.literal(true).optional(),
  topics: z.array(z.enum(PEER_SUPPORT_TOPICS)).max(PEER_SUPPORT_TOPICS.length).default([]),
  location: pointSchema.optional(),
}).strict();

export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const [profile, adultConsent, locationConsent] = await Promise.all([
    PeerSupportProfile.findOne({ userId: ctx.userId }).lean() as Promise<{
      available?: boolean;
      adultAttestedAt?: Date | null;
      topics?: string[];
      availableUntil?: Date | null;
    } | null>,
    hasConsent(ctx.userId, "peer-support"),
    hasConsent(ctx.userId, "peer-support-location"),
  ]);
  const active = Boolean(profile?.available && profile.availableUntil && profile.availableUntil > new Date());
  return success({
    available: active,
    adultAttested: Boolean(profile?.adultAttestedAt && adultConsent),
    topics: active ? profile?.topics ?? [] : [],
    availableUntil: active ? profile?.availableUntil?.toISOString() ?? null : null,
    consents: { peerSupport: adultConsent, approximateLocation: locationConsent },
    notice: "Peer support is for adults and non-emergency situations. It is not therapy, a crisis service or emergency dispatch.",
  }, ctx.requestId);
});

export const PUT = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "peer-support-availability", limit: 10 } });
  const body = await parseBody(request, schema);
  if (!body.available) {
    await PeerSupportProfile.updateOne(
      { userId: ctx.userId },
      { $set: { available: false }, $unset: { matchPoint: 1, availableUntil: 1 } },
    );
    await AuditLog.create({
      actorId: ctx.userId,
      actorType: "user",
      action: "peer_support.availability_disabled",
      resourceType: "peer_support_profile",
      requestId: ctx.requestId,
    });
    return success({ available: false }, ctx.requestId);
  }
  if (!body.adultAttestation) throw new HttpError(422, "ADULT_ATTESTATION_REQUIRED", "Confirm that you are at least 18 years old.");
  if (!body.topics.length) throw new HttpError(422, "TOPIC_REQUIRED", "Select at least one peer-support topic.");
  if (!body.location) throw new HttpError(422, "LOCATION_REQUIRED", "A current location is required to appear in nearby matches.");
  await requirePeerSupportConsents(ctx.userId);
  const availableUntil = new Date(Date.now() + 4 * 60 * 60 * 1000);
  const profile = await PeerSupportProfile.findOneAndUpdate(
    { userId: ctx.userId },
    {
      $set: {
        available: true,
        adultAttestedAt: new Date(),
        topics: [...new Set(body.topics)],
        matchPoint: coarseMatchPoint(body.location.lat, body.location.lng),
        availableUntil,
      },
      $setOnInsert: { userId: ctx.userId },
    },
    { upsert: true, new: true },
  ).select("available topics availableUntil");
  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: "peer_support.availability_enabled",
    resourceType: "peer_support_profile",
    resourceId: String(profile._id),
    requestId: ctx.requestId,
    metadata: { topics: [...new Set(body.topics)] },
  });
  return success({
    available: true,
    topics: profile.topics,
    availableUntil: profile.availableUntil?.toISOString() ?? availableUntil.toISOString(),
    locationPrecision: "coarse",
  }, ctx.requestId);
});
