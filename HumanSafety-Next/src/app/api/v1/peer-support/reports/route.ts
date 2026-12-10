import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, PeerSupportReport, PeerSupportRequest } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { PEER_SUPPORT_REPORT_CATEGORIES, blockPeerSupportUser } from "@/server/mobile/peer-support";

const schema = z.object({
  requestId: z.string(),
  category: z.enum(PEER_SUPPORT_REPORT_CATEGORIES),
  details: z.string().trim().max(1000).optional(),
}).strict();

export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "peer-support-report", limit: 5 } });
  const body = await parseBody(request, schema);
  const requestId = objectId(body.requestId, "Peer-support request");
  const item = await PeerSupportRequest.findOne({
    _id: requestId,
    $or: [{ requesterId: ctx.userId }, { supporterId: ctx.userId }],
  }).lean() as { requesterId: unknown; supporterId: unknown } | null;
  if (!item) throw new HttpError(404, "NOT_FOUND", "Peer-support connection not found.");
  const reportedId = String(item.requesterId) === ctx.userId ? String(item.supporterId) : String(item.requesterId);
  const report = await PeerSupportReport.create({
    reporterId: ctx.userId,
    reportedId,
    requestId,
    category: body.category,
    details: body.details,
  });
  await blockPeerSupportUser(ctx.userId, reportedId);
  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: "peer_support.user_reported",
    resourceType: "peer_support_report",
    resourceId: String(report._id),
    requestId: ctx.requestId,
    metadata: { category: body.category },
  });
  return success({ id: String(report._id), status: "new", userBlocked: true }, ctx.requestId);
});
