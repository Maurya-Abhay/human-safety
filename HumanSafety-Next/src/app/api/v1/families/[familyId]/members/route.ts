import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { FamilyMember, User } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const GET = route<{ familyId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const id = objectId((await params).familyId, "Family");
  if (!(await FamilyMember.exists({ familyId: id, userId: ctx.userId, state: "active" }))) throw new HttpError(404, "NOT_FOUND", "Family not found.");
  const members = await FamilyMember.find({ familyId: id, state: "active" }).limit(100).lean() as any[];
  const users = await User.find({ _id: { $in: members.map((m) => m.userId) } }).select("displayName").lean() as any[];
  const names = new Map(users.map((u) => [String(u._id), u.displayName]));
  return success({ items: members.map((m) => ({
    id: String(m._id),
    userId: String(m.userId),
    displayName: names.get(String(m.userId)) ?? "User",
    role: m.role,
    joinedAt: m.joinedAt.toISOString(),
    isMe: String(m.userId) === ctx.userId,
    familyAlertPreferences: {
      sos: m.familyAlertPreferences?.sos === true,
      checkIns: m.familyAlertPreferences?.checkIns === true,
    },
  })) }, ctx.requestId);
});
