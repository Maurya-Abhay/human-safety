import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, Family, FamilyMember, FamilySafePlace } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

type Params = { familyId: string; safePlaceId: string };

export const DELETE = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const { familyId: rawFamilyId, safePlaceId: rawPlaceId } = await params;
  const familyId = objectId(rawFamilyId, "Family");
  const safePlaceId = objectId(rawPlaceId, "Safe place");
  if (!(await Family.exists({ _id: familyId, status: "active" })) ||
      !(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) {
    throw new HttpError(404, "NOT_FOUND", "Family not found.");
  }
  const place = await FamilySafePlace.findOneAndUpdate(
    { _id: safePlaceId, familyId, ownerId: ctx.userId, state: "active" },
    { $set: { state: "removed" }, $unset: { lat: "", lng: "", radiusMeters: "", name: "", category: "", recipientIds: "" } },
    { new: true },
  );
  if (!place) throw new HttpError(404, "NOT_FOUND", "Active safe place not found.");
  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: "family.safe_place.removed",
    resourceType: "family_safe_place",
    resourceId: String(place._id),
    requestId: ctx.requestId,
  });
  return success({ id: String(place._id), removed: true }, ctx.requestId);
});
