import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { OrganizationMember } from "@/server/db/models";
import { coordinateSchema } from "@/server/mobile/schemas";
import { orgContext } from "@/server/mobile/org";
import { parseBody, route } from "@/server/mobile/http";

/**
 * Ambulance unit position. Only while the operator has chosen to be available or busy, and only the latest point is
 * kept. It is shown to a requester solely while that operator is working that requester's accepted case.
 */
export const POST = route<{ organizationId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await orgContext(request, (await params).organizationId, { types: ["ambulance"], rate: { key: "org-location", limit: 60 } });
  if (ctx.member.availability === "offline") throw new HttpError(409, "OFFLINE", "Set your status to available or busy before sharing your position.");
  const point = await parseBody(request, coordinateSchema);
  const capturedAt = point.capturedAt ? new Date(point.capturedAt) : new Date();
  if (capturedAt.getTime() > Date.now() + 2 * 60_000) throw new HttpError(422, "INVALID_TIMESTAMP", "capturedAt is in the future.");
  await OrganizationMember.updateOne({ _id: ctx.member._id }, { $set: { lastLocation: { lat: point.lat, lng: point.lng, accuracy: point.accuracy, capturedAt } } });
  return success({ recorded: true }, ctx.requestId);
});
