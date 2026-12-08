import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { InAppNotification } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { route } from "@/server/mobile/http";

export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  return success({ unread: await InAppNotification.countDocuments({ userId: ctx.userId, readAt: null }) }, ctx.requestId);
});
