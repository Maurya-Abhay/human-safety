import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { CaseUpdate, OrganizationRequest } from "@/server/db/models";
import { orgContext } from "@/server/mobile/org";
import { objectId, parseBody, route } from "@/server/mobile/http";

const schema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("note"), note: z.string().trim().min(1).max(1000), visibleToRequester: z.boolean().default(false) }),
  z.object({ kind: z.literal("eta"), etaMinutes: z.number().int().min(0).max(1440), note: z.string().trim().max(300).optional() }),
]);

/** Operational notes (internal by default) and ETA updates (always visible to the requester). Only the assignee or an org admin may post. */
export const POST = route<{ organizationId: string; caseId: string }>(async (request: NextRequest, { params }) => {
  const { organizationId, caseId } = await params;
  const ctx = await orgContext(request, organizationId, { rate: { key: "case-update", limit: 60 } });
  const doc = await OrganizationRequest.findOne({ _id: objectId(caseId, "Case"), organizationId: ctx.org._id }).select("state assignedMemberId").lean() as { state: string; assignedMemberId?: unknown } | null;
  if (!doc) throw new HttpError(404, "NOT_FOUND", "Case not found.");
  if (!["accepted", "in-progress"].includes(doc.state)) throw new HttpError(409, "INVALID_STATE", "Updates can be added only while the case is accepted or in progress.");
  if (ctx.member.role !== "admin" && String(doc.assignedMemberId) !== String(ctx.member._id)) throw new HttpError(403, "NOT_ASSIGNED", "Only the assigned team member can add updates.");
  const body = await parseBody(request, schema);
  const created = await CaseUpdate.create({
    caseId, organizationId: ctx.org._id, actorType: "member", actorId: ctx.member._id, kind: body.kind, note: body.note,
    ...(body.kind === "eta" ? { etaMinutes: body.etaMinutes, visibleToRequester: true } : { visibleToRequester: body.visibleToRequester }),
  });
  return success({ id: String(created._id) }, ctx.requestId);
});
