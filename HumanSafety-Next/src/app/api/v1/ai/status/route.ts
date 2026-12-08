import type { NextRequest } from "next/server";
import { env } from "@/lib/env";
import { success } from "@/lib/http";
import { userContext } from "@/server/mobile/context";
import { route } from "@/server/mobile/http";

/** Whether the assistant can answer. The provider and model names are not exposed. */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  return success({
    available: env.AI_PROVIDER === "openai" && Boolean(env.AI_API_KEY) && Boolean(env.AI_MODEL),
    limits: {
      locationAndProfileData: "not-loaded-or-sent-by-default",
      exactPhoneAndEmailPatterns: "redacted-before-provider-request",
      emergencyDispatch: false,
    },
  }, ctx.requestId);
});
