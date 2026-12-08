import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { cancelEmergency } from "@/server/mobile/emergency";
import { objectId, parseBody, route } from "@/server/mobile/http";

/** Owner cancels (for example a false alarm). Everyone who was alerted is told it was cancelled. */
export const POST = route<{ emergencyId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "emergency-cancel", limit: 20 } });
  const { reason } = await parseBody(request, z.object({ reason: z.string().trim().min(2).max(500) }));
  const id = objectId((await params).emergencyId, "Emergency");
  const result = await cancelEmergency({ id: ctx.userId, displayName: ctx.user.displayName }, id, reason);
  if (!result) throw new HttpError(404, "NOT_FOUND", "Active emergency not found.");
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "emergency.cancelled", resourceType: "emergency", resourceId: id, reason, requestId: ctx.requestId });
  return success(result, ctx.requestId);
});
