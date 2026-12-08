import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { FREE_ENTITLEMENTS, VIP_ENTITLEMENTS, entitlementsFor } from "@/server/entitlements";
import { userContext } from "@/server/mobile/context";
import { route } from "@/server/mobile/http";

/** What this account may do, and what VIP adds. Essential safety features are the same for everyone. */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  return success({
    current: entitlementsFor(ctx.user),
    free: FREE_ENTITLEMENTS,
    vip: VIP_ENTITLEMENTS,
    alwaysFree: ["sos", "trusted-contact-alerts", "automatic-organization-sos", "crash-and-fall-detection", "hardware-sos", "check-ins", "live-location-during-sos", "nearby-organizations"],
  }, ctx.requestId);
});
