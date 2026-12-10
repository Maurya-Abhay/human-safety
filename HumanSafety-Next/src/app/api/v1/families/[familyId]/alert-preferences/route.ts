import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, FamilyMember } from "@/server/db/models";
import { hasConsent } from "@/server/mobile/consent";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";

type Params = { familyId: string };
const schema = z.object({ sos: z.boolean().optional(), checkIns: z.boolean().optional() })
  .refine((value) => value.sos !== undefined || value.checkIns !== undefined, "At least one preference is required.");

export const GET = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const familyId = objectId((await params).familyId, "Family");
  const member = await FamilyMember.findOne({ familyId, userId: ctx.userId, state: "active" })
    .select("familyAlertPreferences")
    .lean() as { familyAlertPreferences?: { sos?: boolean; checkIns?: boolean } } | null;
  if (!member) throw new HttpError(404, "NOT_FOUND", "Family not found.");
  return success({ sos: member.familyAlertPreferences?.sos === true, checkIns: member.familyAlertPreferences?.checkIns === true }, ctx.requestId);
});

export const PATCH = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const body = await parseBody(request, schema);
  const familyId = objectId((await params).familyId, "Family");
  const member = await FamilyMember.findOne({ familyId, userId: ctx.userId, state: "active" });
  if (!member) throw new HttpError(404, "NOT_FOUND", "Family not found.");
  if (Object.values(body).some(Boolean) && !(await hasConsent(ctx.userId, "family-emergency-alerts"))) {
    throw new HttpError(403, "CONSENT_REQUIRED", "Grant consent to family alerts before enabling them.");
  }
  if (body.sos !== undefined) member.set("familyAlertPreferences.sos", body.sos);
  if (body.checkIns !== undefined) member.set("familyAlertPreferences.checkIns", body.checkIns);
  await member.save();
  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: "family.alert_preferences.changed",
    resourceType: "family_member",
    resourceId: String(member._id),
    requestId: ctx.requestId,
    metadata: body,
  });
  const preferences = member.get("familyAlertPreferences") as { sos?: boolean; checkIns?: boolean };
  return success({ sos: preferences.sos === true, checkIns: preferences.checkIns === true }, ctx.requestId);
});
