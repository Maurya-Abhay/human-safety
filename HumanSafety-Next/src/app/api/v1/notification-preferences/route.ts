import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { NotificationPreference } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { parseBody, route } from "@/server/mobile/http";

const key = z.string().regex(/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$/, "Preference keys look like emergency.alert.").max(60);
const schema = z.object({ preferences: z.record(key, z.object({ enabled: z.boolean(), channels: z.array(z.enum(["push", "sms", "email", "in-app"])).max(4) })).refine((value) => Object.keys(value).length <= 40, "Too many preference keys.") });

export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const item = await NotificationPreference.findOne({ ownerId: ctx.userId }).lean() as { preferences?: unknown } | null;
  return success({ preferences: item?.preferences ?? {} }, ctx.requestId);
});

/** Per-type switches. Safety alerts about your own emergencies are not affected by these. */
export const PUT = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const { preferences } = await parseBody(request, schema);
  await NotificationPreference.findOneAndUpdate({ ownerId: ctx.userId }, { $set: { preferences } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  return success({ preferences }, ctx.requestId);
});
