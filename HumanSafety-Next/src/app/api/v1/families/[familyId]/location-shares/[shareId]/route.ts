import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, FamilyLocationShare, FamilyMember } from "@/server/db/models";
import { hasConsent } from "@/server/mobile/consent";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";

type Params = { familyId: string; shareId: string };
const updateSchema = z.object({
  state: z.enum(["active", "paused"]).optional(),
  precision: z.enum(["approximate", "precise"]).optional(),
}).refine((value) => value.state !== undefined || value.precision !== undefined, "At least one field is required.");

export const PATCH = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const body = await parseBody(request, updateSchema);
  const { familyId: rawFamilyId, shareId: rawShareId } = await params;
  const familyId = objectId(rawFamilyId, "Family");
  const shareId = objectId(rawShareId, "Location share");
  const share = await FamilyLocationShare.findOne({ _id: shareId, familyId, ownerId: ctx.userId });
  if (!share) throw new HttpError(404, "NOT_FOUND", "Family location share not found.");
  if (!(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) {
    throw new HttpError(404, "NOT_FOUND", "Family location share not found.");
  }
  if (share.state === "stopped" || share.state === "expired" || share.expiresAt <= new Date()) {
    throw new HttpError(409, "LOCATION_SHARE_INACTIVE", "This family location share cannot be changed.");
  }
  if (body.state === "active" && !(await hasConsent(ctx.userId, "family-location-sharing"))) {
    throw new HttpError(403, "CONSENT_REQUIRED", "Grant family location-sharing consent before resuming.");
  }
  const unsetLatest = body.state === "paused" || (body.precision !== undefined && body.precision !== share.precision);
  await FamilyLocationShare.updateOne({ _id: share._id }, {
    $set: { ...(body.state ? { state: body.state } : {}), ...(body.precision ? { precision: body.precision } : {}) },
    ...(unsetLatest ? { $unset: { latestPoint: "" } } : {}),
  });
  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: "family.location_share.changed",
    resourceType: "family_location_share",
    resourceId: String(share._id),
    requestId: ctx.requestId,
    metadata: { ...body, latestPointCleared: unsetLatest },
  });
  return success({ id: String(share._id), state: body.state ?? share.state, precision: body.precision ?? share.precision, latestPointCleared: unsetLatest }, ctx.requestId);
});

export const DELETE = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const { familyId: rawFamilyId, shareId: rawShareId } = await params;
  const familyId = objectId(rawFamilyId, "Family");
  const shareId = objectId(rawShareId, "Location share");
  const share = await FamilyLocationShare.findOneAndUpdate(
    { _id: shareId, familyId, ownerId: ctx.userId, state: { $in: ["active", "paused"] } },
    { $set: { state: "stopped", revokedAt: new Date() }, $unset: { latestPoint: "" } },
    { new: true },
  );
  if (!share) throw new HttpError(404, "NOT_FOUND", "Active family location share not found.");
  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: "family.location_share.stopped",
    resourceType: "family_location_share",
    resourceId: String(share._id),
    requestId: ctx.requestId,
  });
  return success({ id: String(share._id), state: share.state }, ctx.requestId);
});
