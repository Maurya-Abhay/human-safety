import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, FamilyJourney, FamilyMember } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";

type Params = { familyId: string; journeyId: string };

export const PATCH = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const { state } = await parseBody(request, z.object({ state: z.enum(["completed", "cancelled"]) }));
  const { familyId: rawFamilyId, journeyId: rawJourneyId } = await params;
  const familyId = objectId(rawFamilyId, "Family");
  const journeyId = objectId(rawJourneyId, "Journey");
  if (!(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) {
    throw new HttpError(404, "NOT_FOUND", "Family not found.");
  }
  const journey = await FamilyJourney.findOneAndUpdate(
    { _id: journeyId, familyId, ownerId: ctx.userId, state: "active", expiresAt: { $gt: new Date() } },
    { $set: { state, completedAt: new Date() }, $unset: { latestPoint: "" } },
    { new: true },
  );
  if (!journey) throw new HttpError(404, "NOT_FOUND", "Active journey not found.");
  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: state === "completed" ? "family.journey.completed" : "family.journey.cancelled",
    resourceType: "family_journey",
    resourceId: String(journey._id),
    requestId: ctx.requestId,
  });
  return success({ id: String(journey._id), state: journey.state }, ctx.requestId);
});
