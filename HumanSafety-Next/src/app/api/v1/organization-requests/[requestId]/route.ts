import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { CaseUpdate, Organization, OrganizationMember, OrganizationRequest } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { DISCLAIMER } from "@/server/mobile/org";
import { objectId, route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const GET = route<{ requestId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const doc = await OrganizationRequest.findOne({ _id: objectId((await params).requestId, "Request"), requesterId: ctx.userId }).lean() as any;
  if (!doc) throw new HttpError(404, "NOT_FOUND", "Request not found.");
  const [org, updates] = await Promise.all([
    Organization.findById(doc.organizationId).select("name orgType phone").lean() as Promise<any>,
    CaseUpdate.find({ caseId: doc._id, visibleToRequester: true }).sort({ createdAt: 1 }).limit(100).lean() as Promise<any[]>,
  ]);

  // The responder's last position is shown only while the accepted assignee is working this request.
  let tracking: { lat: number; lng: number; capturedAt: string; etaMinutes: number | null } | null = null;
  if (["accepted", "in-progress"].includes(doc.state) && org?.orgType === "ambulance" && doc.assignedMemberId) {
    const member = await OrganizationMember.findById(doc.assignedMemberId).select("lastLocation availability status").lean() as any;
    const at = member?.lastLocation?.capturedAt as Date | undefined;
    if (member?.status === "active" && member.availability !== "offline" && at && Date.now() - at.getTime() < 5 * 60_000) {
      const eta = [...updates].reverse().find((u) => u.kind === "eta");
      tracking = { lat: member.lastLocation.lat, lng: member.lastLocation.lng, capturedAt: at.toISOString(), etaMinutes: eta?.etaMinutes ?? null };
    }
  }
  return success({
    id: String(doc._id), state: doc.state, dataScope: doc.dataScope, note: doc.note ?? null, createdAt: doc.createdAt.toISOString(),
    organization: org ? { id: String(doc.organizationId), name: org.name, orgType: org.orgType, phone: org.phone ?? null } : null,
    updates: updates.map((u) => ({ id: String(u._id), kind: u.kind, toState: u.toState ?? null, note: u.kind === "status" ? null : u.note ?? null, etaMinutes: u.etaMinutes ?? null, at: u.createdAt.toISOString() })),
    tracking, canCancel: ["submitted", "queued", "delivered", "acknowledged", "accepted"].includes(doc.state), disclaimer: DISCLAIMER,
  }, ctx.requestId);
});
