import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { issueTokens, registerDevice } from "@/server/auth/tokens";
import { parseBody, route } from "@/server/mobile/http";
import { validateOrigin } from "@/server/security/request";
import { deviceSchema } from "@/server/mobile/schemas";
import { authenticateUser } from "@/server/auth/user-login";

const schema = z.object({
  phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/, "Use an international phone number, e.g. +919876543210."),
  password: z.string().min(1).max(128),
  device: deviceSchema,
});

export const POST = route(async (request: NextRequest) => {
  if (!validateOrigin(request)) throw new HttpError(403, "ORIGIN_NOT_ALLOWED", "The request origin is not allowed.");
  const body = await parseBody(request, schema);
  const user = await authenticateUser(request, body);
  const device = await registerDevice(String(user._id), body.device);
  const tokens = await issueTokens(String(user._id), String(device._id));
  return success({ user: { id: String(user._id), displayName: user.displayName, phone: user.phone }, deviceId: String(device._id), ...tokens });
});
