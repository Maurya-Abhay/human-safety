import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { rotateRefreshToken } from "@/server/auth/tokens";
import { connectDb } from "@/server/db/mongoose";
import { parseBody, route } from "@/server/mobile/http";
import { recordSecurityEvent } from "@/server/security/events";
import { enforceRateLimit, rateLimitKey } from "@/server/security/request";

const schema = z.object({ refreshToken: z.string().min(40).max(200) });

/** No cookie or Bearer token is involved, so no Origin check applies; the refresh token is the credential. */
export const POST = route(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const limit = await enforceRateLimit(rateLimitKey("refresh-ip", ip), 30);
  if (!limit.success) throw new HttpError(429, "RATE_LIMITED", "Too many requests. Try again shortly.");
  const { refreshToken } = await parseBody(request, schema);
  await connectDb();
  const result = await rotateRefreshToken(refreshToken);
  if (result.reuseDetectedFor) {
    await recordSecurityEvent(request, "auth.refresh_token_reuse_detected", { actorType: "user", actorId: result.reuseDetectedFor.userId, resourceType: "user_session", metadata: { deviceId: result.reuseDetectedFor.deviceId } });
    throw new HttpError(401, "REFRESH_TOKEN_REUSED", "This session was ended for your safety. Sign in again.");
  }
  return success(result.tokens);
});
