import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { revokeAllDevices } from "@/server/auth/tokens";
import { userContext } from "@/server/mobile/context";
import { route } from "@/server/mobile/http";

export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  await revokeAllDevices(ctx.userId);
  return success({ sessionsRevoked: true }, ctx.requestId);
});
