import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, Family, FamilyInviteLink, FamilyMember } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { parseBody, route } from "@/server/mobile/http";
import { INVITE_CODE_PATTERN, hashInviteCode } from "@/server/mobile/family-invite-link";

const schema = z.object({ code: z.string().trim().regex(INVITE_CODE_PATTERN, "That invitation code is not valid.") });

/** Join a family with a single-use code from a link or QR code. The person is a plain member and shares NO location until they separately consent. */
export const POST = route(async (request: NextRequest) => {
  // Tight limit: codes are 256-bit, but guessing attempts should still be throttled per person.
  const ctx = await userContext(request, { rate: { key: "family-join-code", limit: 10 } });
  const { code } = await parseBody(request, schema);
  const claimed = await FamilyInviteLink.findOneAndUpdate(
    { tokenHash: hashInviteCode(code), state: "active", expiresAt: { $gt: new Date() } },
    { $set: { state: "used", usedBy: ctx.userId, usedAt: new Date() } },
  ).select("+tokenHash") as { _id: unknown; familyId: unknown } | null;
  if (!claimed) throw new HttpError(404, "INVITE_NOT_FOUND", "This invitation link is invalid, expired or already used.");
  const family = await Family.findOne({ _id: claimed.familyId, status: "active" }).select("name").lean() as { name: string } | null;
  if (!family) throw new HttpError(409, "FAMILY_UNAVAILABLE", "This family is no longer active.");
  if (await FamilyMember.exists({ familyId: claimed.familyId, userId: ctx.userId, state: "active" })) throw new HttpError(409, "ALREADY_MEMBER", "You are already a member of this family.");
  // Always a plain member: administrator roles are only granted by an explicit phone invitation.
  await FamilyMember.updateOne({ familyId: claimed.familyId, userId: ctx.userId }, { $set: { role: "member", state: "active", joinedAt: new Date(), familyAlertPreferences: { sos: false, checkIns: false } } }, { upsert: true, setDefaultsOnInsert: true });
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "family.invite-link.joined", resourceType: "family_invite_link", resourceId: String(claimed._id), requestId: ctx.requestId });
  return success({ familyId: String(claimed.familyId), familyName: family.name, joined: true, role: "member", locationSharing: "off" }, ctx.requestId);
});
