import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { pushTokenHash } from "@/server/auth/tokens";
import { Device } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { ownDevice } from "@/server/mobile/devices";
import { parseBody, route } from "@/server/mobile/http";
import { encryptSecret } from "@/server/security/mfa";

const schema = z.object({ provider: z.literal("fcm"), token: z.string().trim().min(20).max(4096) });
type Params = { deviceId: string };

/** Registers or rotates the push token. The token is stored encrypted and is never returned. */
export const PUT = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const device = await ownDevice(ctx, (await params).deviceId);
  const { provider, token } = await parseBody(request, schema);
  const hash = pushTokenHash(token);
  // A token identifies one app install: detach it from any other device row (e.g. after an account switch).
  await Device.updateMany({ pushTokenHash: hash, _id: { $ne: device._id } }, { $set: { pushProvider: "none" }, $unset: { pushTokenEncrypted: "", pushTokenHash: "" } });
  await Device.updateOne({ _id: device._id }, { $set: { pushProvider: provider, pushTokenEncrypted: encryptSecret(token), pushTokenHash: hash, pushTokenUpdatedAt: new Date() } });
  return success({ registered: true, provider }, ctx.requestId);
});

export const DELETE = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const device = await ownDevice(ctx, (await params).deviceId);
  await Device.updateOne({ _id: device._id }, { $set: { pushProvider: "none" }, $unset: { pushTokenEncrypted: "", pushTokenHash: "" } });
  return success({ registered: false }, ctx.requestId);
});
