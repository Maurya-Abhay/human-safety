import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { Device } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { deviceDto } from "@/server/mobile/devices";
import { route } from "@/server/mobile/http";

/** Signed-in devices (each one is a session family). */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const devices = await Device.find({ userId: ctx.userId, revokedAt: null }).sort({ lastSeenAt: -1 }).limit(50).lean();
  return success({ items: devices.map((device) => deviceDto(device, ctx.deviceId)) }, ctx.requestId);
});
