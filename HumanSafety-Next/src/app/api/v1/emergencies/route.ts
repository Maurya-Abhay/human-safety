import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { Emergency } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { createEmergency } from "@/server/mobile/emergency";
import { paginate, parseBody, requireIdempotencyKey, route } from "@/server/mobile/http";

const schema = z.object({
  category: z.enum(["medical", "accident", "personal-safety", "family", "vehicle", "unsafe", "other"]),
  note: z.string().max(2000).optional(),
  /** Only "manual" or "hardware" can be claimed by the app; crash/fall alerts are created by the device-event flow. */
  triggerSource: z.enum(["manual", "hardware"]).default("manual"),
  locationSnapshot: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), accuracy: z.number().min(0).optional(), capturedAt: z.string().datetime().optional() }).optional(),
});

export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "emergency-create", limit: 20 } });
  const body = await parseBody(request, schema);
  const key = requireIdempotencyKey(request);
  try {
    const result = await createEmergency({ id: ctx.userId, displayName: ctx.user.displayName, vipActive: ctx.user.vipActive }, body, key);
    return success(result, ctx.requestId);
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new HttpError(409, "IDEMPOTENCY_CONFLICT", "A duplicate event was already created.");
    throw error;
  }
});

export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const page = await paginate(Emergency, { ownerId: ctx.userId }, request, "category state escalationLevel createdAt cancellationReason", (item: { _id: unknown; category: string; state: string; escalationLevel: number; createdAt: Date; cancellationReason?: string }) => ({
    id: String(item._id), category: item.category, state: item.state, escalationLevel: item.escalationLevel, createdAt: item.createdAt.toISOString(), reason: item.cancellationReason ?? null,
  }));
  return success(page, ctx.requestId);
});
