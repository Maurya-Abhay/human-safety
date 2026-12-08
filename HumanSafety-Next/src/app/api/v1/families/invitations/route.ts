import type { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { success } from "@/lib/http";
import { Family, FamilyInvitation } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { route } from "@/server/mobile/http";

/** Invitations addressed to the signed-in person's phone number. */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const hash = createHash("sha256").update(ctx.user.phone).digest("hex");
  const items = await FamilyInvitation.find({ inviteePhoneHash: hash, state: "pending", expiresAt: { $gt: new Date() } }).limit(50).lean();
  const families = await Family.find({ _id: { $in: items.map((i) => i.familyId) } }).select("name").lean() as { _id: unknown; name: string }[];
  const names = new Map(families.map((f) => [String(f._id), f.name]));
  return success({ items: items.map((i) => ({ id: String(i._id), familyId: String(i.familyId), familyName: names.get(String(i.familyId)) ?? "Family", role: i.role, expiresAt: i.expiresAt.toISOString(), createdAt: i.createdAt.toISOString() })) }, ctx.requestId);
});
