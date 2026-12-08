import "server-only";
import { HttpError } from "@/lib/errors";
import { Device } from "@/server/db/models";
import { objectId } from "@/server/mobile/http";
import type { UserContext } from "@/server/mobile/context";

/* eslint-disable @typescript-eslint/no-explicit-any */
export function deviceDto(device: any, currentDeviceId: string | null) {
  return {
    id: String(device._id),
    platform: device.platform,
    label: device.label ?? null,
    appVersion: device.appVersion ?? null,
    osVersion: device.osVersion ?? null,
    pushRegistered: device.pushProvider !== "none",
    pushProvider: device.pushProvider,
    lastSeenAt: device.lastSeenAt?.toISOString?.() ?? null,
    createdAt: device.createdAt?.toISOString?.() ?? null,
    current: String(device._id) === currentDeviceId,
  };
}

/** Resolves `current` or an id to one of the caller's own, non-revoked devices. */
export async function ownDevice(ctx: UserContext, idParam: string) {
  const id = idParam === "current" ? ctx.deviceId : objectId(idParam, "Device");
  if (!id) throw new HttpError(409, "NO_CURRENT_DEVICE", "This session is not linked to a registered device. Sign in again from the app.");
  const device = await Device.findOne({ _id: id, userId: ctx.userId, revokedAt: null });
  if (!device) throw new HttpError(404, "NOT_FOUND", "Device not found.");
  return device;
}
