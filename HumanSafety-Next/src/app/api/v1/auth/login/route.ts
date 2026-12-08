import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { issueTokens, registerDevice } from "@/server/auth/tokens";
import { connectDb } from "@/server/db/mongoose";
import { User } from "@/server/db/models";
import { parseBody, route } from "@/server/mobile/http";
import { recordSecurityEvent } from "@/server/security/events";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";
import { deviceSchema } from "@/server/mobile/schemas";

const schema = z.object({
  phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/, "Use an international phone number, e.g. +919876543210."),
  password: z.string().min(1).max(128),
  device: deviceSchema,
});

// Verified against when the phone is unknown so response time does not reveal which numbers are registered.
const timingDecoy = hashPassword("timing-decoy-not-a-real-password");

export const POST = route(async (request: NextRequest) => {
  if (!validateOrigin(request)) throw new HttpError(403, "ORIGIN_NOT_ALLOWED", "The request origin is not allowed.");
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const body = await parseBody(request, schema);
  const [byIp, byPhone] = await Promise.all([
    enforceRateLimit(rateLimitKey("login-ip", ip), 20),
    enforceRateLimit(rateLimitKey("login-phone", body.phone), 6),
  ]);
  if (!byIp.success || !byPhone.success) {
    await recordSecurityEvent(request, "auth.user_login.rate_limited", { actorType: "system", resourceType: "user_session" });
    throw new HttpError(429, "RATE_LIMITED", "Too many sign-in attempts. Try again later.");
  }

  await connectDb();
  const user = await User.findOne({ phone: body.phone }).select("+passwordHash");
  const ok = await verifyPassword(body.password, user ? user.passwordHash : await timingDecoy);
  if (!user || !ok || user.status !== "active") {
    await recordSecurityEvent(request, "auth.user_login.failed", { actorType: user ? "user" : "system", actorId: user ? String(user._id) : undefined, resourceType: "user_session" });
    throw new HttpError(401, "INVALID_CREDENTIALS", "Invalid phone or password.");
  }

  const device = await registerDevice(String(user._id), body.device);
  const tokens = await issueTokens(String(user._id), String(device._id));
  return success({ user: { id: String(user._id), displayName: user.displayName, phone: user.phone }, deviceId: String(device._id), ...tokens });
});
