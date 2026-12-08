import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { revokeDevice } from "@/server/auth/tokens";
import { userContext } from "@/server/mobile/context";
import { deviceDto, ownDevice } from "@/server/mobile/devices";
import { parseBody, route } from "@/server/mobile/http";

const patchSchema = z.object({
  label: z.string().trim().min(1).max(80).optional(),
  appVersion: z.string().trim().max(30).optional(),
  osVersion: z.string().trim().max(30).optional(),
});

type Params = { deviceId: string };

/** `deviceId` may be `current`. */
export const PATCH = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const device = await ownDevice(ctx, (await params).deviceId);
  Object.assign(device, await parseBody(request, patchSchema), { lastSeenAt: new Date() });
  await device.save();
  return success(deviceDto(device, ctx.deviceId), ctx.requestId);
});

/** Signs the device out everywhere: access sessions, refresh tokens and push token are revoked. */
export const DELETE = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const device = await ownDevice(ctx, (await params).deviceId);
  await revokeDevice(ctx.userId, String(device._id));
  return success({ revoked: true }, ctx.requestId);
});
