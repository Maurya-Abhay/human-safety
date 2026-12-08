import { entitlementsFor } from "@/server/entitlements";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { PrivacyRequest } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { isoOrNull, paginate, parseBody, route } from "@/server/mobile/http";
import { requirePassword } from "@/server/mobile/reauth";

const schema = z.object({ type: z.enum(["export", "deletion"]), reason: z.string().trim().max(500).optional(), password: z.string().min(1).max(128) });

/* eslint-disable @typescript-eslint/no-explicit-any */
const dto = (r: any) => ({ id: String(r._id), type: r.type, state: r.state, reviewNote: r.state === "rejected" ? r.reviewNote ?? null : null, readyUntil: isoOrNull(r.readyUntil), completedAt: isoOrNull(r.completedAt), createdAt: isoOrNull(r.createdAt) });

export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  return success(await paginate(PrivacyRequest, { userId: ctx.userId }, request, "type state reviewNote readyUntil completedAt createdAt", dto), ctx.requestId);
});

/**
 * Export requests are ready immediately (the file is generated on download and expires in 7 days).
 * Deletion requests go to staff review for retention and legal checks before anything is erased.
 */
export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const { type, reason, password } = await parseBody(request, schema);
  await requirePassword(ctx.userId, password);

  const open = await PrivacyRequest.findOne({ userId: ctx.userId, type, state: { $in: ["requested", "in-review", "ready"] }, ...(type === "export" ? { readyUntil: { $gt: new Date() } } : {}) }).lean();
  if (open) return success({ ...dto(open), repeated: true }, ctx.requestId);
  if (type === "export") {
    const recent = await PrivacyRequest.countDocuments({ userId: ctx.userId, type: "export", createdAt: { $gt: new Date(Date.now() - 24 * 3600_000) } });
    const maxExports = entitlementsFor(ctx.user).dataExportsPerDay;
    if (recent >= maxExports) throw new HttpError(429, "RATE_LIMITED", `You can request at most ${maxExports} exports per day.`);
  }
  const created = await PrivacyRequest.create({
    userId: ctx.userId, type, reason,
    state: type === "export" ? "ready" : "requested",
    ...(type === "export" ? { readyUntil: new Date(Date.now() + 7 * 86_400_000) } : {}),
  });
  return success(dto(created), ctx.requestId);
});
