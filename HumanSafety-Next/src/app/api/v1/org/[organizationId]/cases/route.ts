import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { OrganizationRequest } from "@/server/db/models";
import { OPEN_STATES } from "@/server/mobile/cases";
import { orgContext } from "@/server/mobile/org";
import { isoOrNull, paginate, route } from "@/server/mobile/http";

const ALL_STATES = ["submitted", "queued", "delivered", "acknowledged", "accepted", "declined", "in-progress", "completed", "cancelled", "expired", "delivery-failed"];

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Case queue for the organization (hospital requests, ambulance assignments, police/help-desk alerts). Minimal fields only. */
export const GET = route<{ organizationId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await orgContext(request, (await params).organizationId);
  const requested = request.nextUrl.searchParams.get("state");
  const states = requested ? requested.split(",") : OPEN_STATES;
  if (states.some((state) => !ALL_STATES.includes(state))) throw new HttpError(422, "INVALID_FILTER", "Unknown state filter.");
  const filter: Record<string, unknown> = { organizationId: ctx.org._id, state: { $in: states } };
  if (request.nextUrl.searchParams.get("mine") === "true") filter.assignedMemberId = ctx.member._id;
  const page = await paginate(OrganizationRequest, filter, request, "state assignedMemberId dataScope note createdAt source", (c: any) => ({
    id: String(c._id), state: c.state, createdAt: isoOrNull(c.createdAt), assigned: Boolean(c.assignedMemberId), assignedToMe: String(c.assignedMemberId ?? "") === String(ctx.member._id),
    source: c.source ?? "user", wantsLocation: (c.dataScope ?? []).includes("location"), notePreview: c.note ? String(c.note).slice(0, 80) : null,
  }));
  return success(page, ctx.requestId);
});
