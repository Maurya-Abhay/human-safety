import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { SosPreference, TrustedContact } from "@/server/db/models";
import { connectDb } from "@/server/db/mongoose";
import { userContext } from "@/server/mobile/context";
import { buildTestModeReport } from "@/server/mobile/test-mode";
import { parseBody, route } from "@/server/mobile/http";

const schema = z.object({ hasLocation: z.boolean().default(false) });

/** Emergency Test Mode: a dry run of the SOS setup. Read-only: creates no emergency and sends no notification of any kind. */
export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "emergency-test", limit: 10 } });
  const body = await parseBody(request, schema);
  await connectDb();
  const [contacts, preference] = await Promise.all([
    TrustedContact.find({ ownerId: ctx.userId, state: "active", consent: true }).select("voiceConsent").lean() as Promise<{ voiceConsent?: boolean }[]>,
    SosPreference.findOne({ userId: ctx.userId }).select("sosCountdownSeconds").lean() as Promise<{ sosCountdownSeconds?: number } | null>,
  ]);
  return success(buildTestModeReport({
    activeContacts: contacts.length,
    contactsWithVoiceConsent: contacts.filter((contact) => contact.voiceConsent).length,
    hasLocation: body.hasLocation,
    countdownSeconds: preference?.sosCountdownSeconds ?? 15,
  }), ctx.requestId);
});
