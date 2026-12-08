import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { InAppNotification } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

export const DELETE = route<{ notificationId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const result = await InAppNotification.deleteOne({ _id: objectId((await params).notificationId, "Notification"), userId: ctx.userId });
  if (!result.deletedCount) throw new HttpError(404, "NOT_FOUND", "Notification not found.");
  return success({ deleted: true }, ctx.requestId);
});
