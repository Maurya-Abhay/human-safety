import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { CheckIn, FamilyMember } from "@/server/db/models";
import { hasConsent } from "@/server/mobile/consent";
import { userContext } from "@/server/mobile/context";
import { isoOrNull, objectId, paginate, parseBody, route } from "@/server/mobile/http";

const schema = z.object({
  title: z.string().trim().min(2).max(150),
  dueAt: z.string().datetime(),
  graceMinutes: z.number().int().min(0).max(1440).default(15),
  familyId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  familyRecipientIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(20).default([]),
});

/* eslint-disable @typescript-eslint/no-explicit-any */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const filter: Record<string, unknown> = { ownerId: ctx.userId };
  const state = request.nextUrl.searchParams.get("state");
  if (state) filter.state = state;
  return success(await paginate(CheckIn, filter, request, "title state dueAt graceMinutes completedAt familyRecipientIds", (x: any) => ({ id: String(x._id), title: x.title, state: x.state, dueAt: isoOrNull(x.dueAt), graceMinutes: x.graceMinutes, completedAt: isoOrNull(x.completedAt), familyRecipientCount: x.familyRecipientIds?.length ?? 0 })), ctx.requestId);
});

export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "checkin-create", limit: 20 } });
  const body = await parseBody(request, schema);
  const dueAt = new Date(body.dueAt);
  if (dueAt.getTime() < Date.now() - 60_000) throw new HttpError(422, "DUE_IN_THE_PAST", "dueAt must be in the future.");
  if ((await CheckIn.countDocuments({ ownerId: ctx.userId, state: { $in: ["scheduled", "reminded", "snoozed"] } })) >= 50) throw new HttpError(409, "TOO_MANY_CHECK_INS", "You have too many open check-ins. Complete or cancel some first.");
  let familyId: ReturnType<typeof objectId> | undefined;
  const familyRecipientIds = [...new Set(body.familyRecipientIds.map((id) => objectId(id, "Family recipient")))];
  if (familyRecipientIds.length) {
    if (!body.familyId) throw new HttpError(422, "FAMILY_REQUIRED", "Select a family for family check-in alerts.");
    familyId = objectId(body.familyId, "Family");
    if (!(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) throw new HttpError(404, "NOT_FOUND", "Family not found.");
    if (!(await hasConsent(ctx.userId, "family-emergency-alerts"))) throw new HttpError(403, "CONSENT_REQUIRED", "Grant consent to family alerts before notifying family members.");
    const optedIn = await FamilyMember.countDocuments({
      familyId,
      userId: { $in: familyRecipientIds, $ne: ctx.userId },
      state: "active",
      "familyAlertPreferences.checkIns": true,
    });
    if (optedIn !== familyRecipientIds.length) throw new HttpError(422, "FAMILY_RECIPIENT_NOT_ALLOWED", "Every family recipient must be active and have opted in to check-in alerts.");
  }
  const checkIn = await CheckIn.create({
    ownerId: ctx.userId,
    title: body.title,
    dueAt,
    graceMinutes: body.graceMinutes,
    state: "scheduled",
    ...(familyRecipientIds.length && familyId ? { familyId, familyRecipientIds } : {}),
  });
  return success({ id: String(checkIn._id), state: checkIn.state, dueAt: checkIn.dueAt.toISOString(), familyRecipientCount: familyRecipientIds.length }, ctx.requestId);
});
