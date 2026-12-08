import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { InAppNotification } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { isoOrNull, paginate, route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const filter: Record<string, unknown> = { userId: ctx.userId };
  if (request.nextUrl.searchParams.get("unread") === "true") filter.readAt = null;
  const page = await paginate(InAppNotification, filter, request, "type title body data readAt createdAt", (n: any) => ({
    id: String(n._id), type: n.type, title: n.title, body: n.body, data: n.data ?? {}, read: Boolean(n.readAt), readAt: isoOrNull(n.readAt), createdAt: isoOrNull(n.createdAt),
  }));
  return success(page, ctx.requestId);
});
