import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { revokeDevice } from "@/server/auth/tokens";
import { revokeSession, USER_COOKIE } from "@/server/auth/session";
import { userContext } from "@/server/mobile/context";
import { route } from "@/server/mobile/http";

export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const response = success({ id: ctx.userId, displayName: ctx.user.displayName, phone: ctx.user.phone, deviceId: ctx.deviceId }, ctx.requestId);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
});

/** Signs out the current device: its access session and refresh tokens end together. */
export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  if (ctx.deviceId) await revokeDevice(ctx.userId, ctx.deviceId);
  else await revokeSession(USER_COOKIE);
  return success({ loggedOut: true }, ctx.requestId);
});
