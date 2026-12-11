import "server-only";
import type { NextRequest } from "next/server";
import { HttpError } from "@/lib/errors";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { connectDb } from "@/server/db/mongoose";
import { User } from "@/server/db/models";
import { recordSecurityEvent } from "@/server/security/events";
import { enforceRateLimit, rateLimitKey } from "@/server/security/request";

const timingDecoy = hashPassword("timing-decoy-not-a-real-password");

export async function authenticateUser(request: NextRequest, credentials: { phone: string; password: string }) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const [byIp, byPhone] = await Promise.all([
    enforceRateLimit(rateLimitKey("login-ip", ip), 20),
    enforceRateLimit(rateLimitKey("login-phone", credentials.phone), 6),
  ]);
  if (!byIp.success || !byPhone.success) {
    await recordSecurityEvent(request, "auth.user_login.rate_limited", { actorType: "system", resourceType: "user_session" });
    throw new HttpError(429, "RATE_LIMITED", "Too many sign-in attempts. Try again later.");
  }

  await connectDb();
  const user = await User.findOne({ phone: credentials.phone }).select("+passwordHash");
  const validPassword = await verifyPassword(credentials.password, user ? user.passwordHash : await timingDecoy);
  if (!user || !validPassword || user.status !== "active") {
    await recordSecurityEvent(request, "auth.user_login.failed", {
      actorType: user ? "user" : "system",
      actorId: user ? String(user._id) : undefined,
      resourceType: "user_session",
    });
    throw new HttpError(401, "INVALID_CREDENTIALS", "Invalid phone or password.");
  }

  return user;
}
