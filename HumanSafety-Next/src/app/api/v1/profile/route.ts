import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, User } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { parseBody, route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
const dto = (user: any) => ({
  id: String(user._id),
  displayName: user.displayName,
  phone: user.phone,
  email: user.email ?? null,
  emailVerified: Boolean(user.email),
  vipActive: Boolean(user.vipActive),
  createdAt: user.createdAt?.toISOString?.() ?? null,
  avatarUrl: user.avatarFileId ? `/api/v1/profile/avatar?v=${user.avatarUpdatedAt?.getTime?.() ?? 0}` : null,
});

export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const user = await User.findById(ctx.userId).select("+avatarFileId avatarContentType avatarUpdatedAt").lean();
  if (!user) throw new HttpError(404, "ACCOUNT_NOT_FOUND", "The account could not be found.");
  return success(dto(user), ctx.requestId);
});

export const PATCH = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const { displayName } = await parseBody(request, z.object({ displayName: z.string().trim().min(2).max(100) }).strict());
  const user = await User.findByIdAndUpdate(ctx.userId, { $set: { displayName } }, { new: true }).select("displayName phone email vipActive createdAt +avatarFileId avatarUpdatedAt");
  if (!user) throw new HttpError(404, "ACCOUNT_NOT_FOUND", "The account could not be found.");
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "user.profile.updated", resourceType: "user", resourceId: ctx.userId, requestId: ctx.requestId, metadata: { fields: ["displayName"] } });
  return success(dto(user), ctx.requestId);
});
