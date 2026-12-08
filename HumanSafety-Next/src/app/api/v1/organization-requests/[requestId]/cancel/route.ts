import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { CaseUpdate, OrganizationMember, OrganizationRequest } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";
import { notifyUser } from "@/server/notifications/notify";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const POST = route<{ requestId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const id = objectId((await params).requestId, "Request");
  const before = await OrganizationRequest.findOne({ _id: id, requesterId: ctx.userId }).select("state organizationId assignedMemberId").lean() as any;
  if (!before) throw new HttpError(404, "NOT_FOUND", "Request not found.");
  const updated = await OrganizationRequest.findOneAndUpdate(
    { _id: id, requesterId: ctx.userId, state: { $in: ["submitted", "queued", "delivered", "acknowledged", "accepted"] } },
    { $set: { state: "cancelled", closedAt: new Date() } }, { new: true },
  ).lean();
  if (!updated) throw new HttpError(409, "INVALID_STATE", "This request can no longer be cancelled. If help is already on the way, contact the organization directly.");
  await CaseUpdate.create({ caseId: id, organizationId: before.organizationId, actorType: "requester", actorId: ctx.userId, kind: "status", fromState: before.state, toState: "cancelled", visibleToRequester: true });
  if (before.assignedMemberId) {
    const member = await OrganizationMember.findById(before.assignedMemberId).select("userId availability").lean() as any;
    if (member) {
      await OrganizationMember.updateOne({ _id: before.assignedMemberId, availability: "busy" }, { $set: { availability: "available" } });
      await notifyUser(String(member.userId), { type: "case.cancelled", title: "Request cancelled", body: "The requester cancelled a case assigned to you.", data: { requestId: String(id) } });
    }
  }
  return success({ id: String(id), state: "cancelled" }, ctx.requestId);
});
