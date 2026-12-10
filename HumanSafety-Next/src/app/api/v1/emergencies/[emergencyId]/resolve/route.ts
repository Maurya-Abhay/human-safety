import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";
import { resolveEmergency } from "@/server/mobile/emergency";

/** Owner marks an active emergency resolved; this is distinct from cancelling an alert. */
export const POST = route<{ emergencyId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "emergency-resolve", limit: 20 } });
  const id = objectId((await params).emergencyId, "Emergency");
  const result = await resolveEmergency({ id: ctx.userId, displayName: ctx.user.displayName }, id);
  if (!result) throw new HttpError(404, "NOT_FOUND", "Active emergency not found.");
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "emergency.resolved", resourceType: "emergency", resourceId: id, requestId: ctx.requestId });
  return success(result, ctx.requestId);
});
