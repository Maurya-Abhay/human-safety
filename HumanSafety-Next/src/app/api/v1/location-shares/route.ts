import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { LocationShare, TrustedContact, User } from "@/server/db/models";
import { hasConsent } from "@/server/mobile/consent";
import { userContext } from "@/server/mobile/context";
import { isoOrNull, objectId, paginate, parseBody, route } from "@/server/mobile/http";
import { notifyUser } from "@/server/notifications/notify";
import { entitlementsFor } from "@/server/entitlements";

const MAX_MINUTES = 72 * 60; // VIP ceiling; free accounts are held to 24 hours below
const schema = z.object({
  purpose: z.string().trim().min(2).max(200),
  recipientIds: z.array(z.string()).min(1).max(20),
  consentVersion: z.string().trim().min(1).max(50),
  precision: z.enum(["approximate", "precise"]).default("approximate"),
  expiresInMinutes: z.number().int().min(5).max(MAX_MINUTES),
});

/* eslint-disable @typescript-eslint/no-explicit-any */
const dto = (x: any) => ({ id: String(x._id), purpose: x.purpose, precision: x.precision, state: x.state, recipientCount: x.recipientIds?.length ?? 0, expiresAt: isoOrNull(x.expiresAt), createdAt: isoOrNull(x.createdAt) });

export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  return success(await paginate(LocationShare, { ownerId: ctx.userId }, request, "purpose precision state recipientIds expiresAt createdAt", dto), ctx.requestId);
});

/**
 * Starts a time-limited share. Every recipient must be one of your active trusted contacts who consented, so a share can
 * never be pushed onto an arbitrary account. Nothing is shared by family membership alone.
 */
export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "location-share-create", limit: 10 } });
  const body = await parseBody(request, schema);
  const ent = entitlementsFor(ctx.user);
  if (body.expiresInMinutes > ent.maxLocationShareHours * 60) throw new HttpError(422, "SHARE_TOO_LONG", `Your plan allows a share of up to ${ent.maxLocationShareHours} hours.`);
  const recipientIds = [...new Set(body.recipientIds.map((id) => objectId(id, "Recipient")))];
  if (!(await hasConsent(ctx.userId, "location-sharing"))) throw new HttpError(403, "CONSENT_REQUIRED", "Record consent to location-sharing before starting a share.");

  const allowed = await TrustedContact.find({ ownerId: ctx.userId, contactUserId: { $in: recipientIds }, state: "active", consent: true }).select("contactUserId").lean() as any[];
  if (allowed.length !== recipientIds.length) throw new HttpError(422, "RECIPIENT_NOT_ALLOWED", "Every recipient must be an active trusted contact who has accepted and consented.");
  if ((await LocationShare.countDocuments({ ownerId: ctx.userId, state: { $in: ["active", "paused"] }, expiresAt: { $gt: new Date() } })) >= ent.maxActiveLocationShares) throw new HttpError(409, "TOO_MANY_SHARES", `You already have ${ent.maxActiveLocationShares} active shares. Stop one first.`);

  const share = await LocationShare.create({ ownerId: ctx.userId, purpose: body.purpose, recipientIds, consentVersion: body.consentVersion, precision: body.precision, expiresAt: new Date(Date.now() + body.expiresInMinutes * 60_000), state: "active" });
  const people = await User.find({ _id: { $in: recipientIds }, status: "active" }).select("_id").lean() as any[];
  await Promise.all(people.map((p) => notifyUser(String(p._id), { type: "location.share_started", title: "Location sharing started", body: `${ctx.user.displayName} is sharing their location with you for a limited time.`, data: { shareId: String(share._id) }, pushBody: "A trusted contact shared their location with you." })));
  return success({ id: String(share._id), state: "active", expiresAt: share.expiresAt.toISOString(), precision: share.precision }, ctx.requestId);
});
