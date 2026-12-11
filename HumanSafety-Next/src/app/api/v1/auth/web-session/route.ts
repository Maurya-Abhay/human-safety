import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { createSession, USER_COOKIE } from "@/server/auth/session";
import { authenticateUser } from "@/server/auth/user-login";
import { parseBody, route } from "@/server/mobile/http";
import { validateOrigin } from "@/server/security/request";

const schema = z.object({
  phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/, "Use an international phone number, e.g. +919876543210."),
  password: z.string().min(1).max(128),
});

export const POST = route(async (request: NextRequest) => {
  if (!validateOrigin(request)) throw new HttpError(403, "ORIGIN_NOT_ALLOWED", "The request origin is not allowed.");
  const credentials = await parseBody(request, schema);
  const user = await authenticateUser(request, credentials);
  await createSession(String(user._id), "user", USER_COOKIE);
  return success({ user: { id: String(user._id), displayName: user.displayName, phone: user.phone } });
});
