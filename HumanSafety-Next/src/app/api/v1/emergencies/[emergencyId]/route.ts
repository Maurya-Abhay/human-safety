import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { Emergency, EmergencyRecipient, Organization, OrganizationRequest } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** `emergencyId` may be `current` (the newest active event). Delivery states come from the provider, never assumed. */
export const GET = route<{ emergencyId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const { emergencyId } = await params;
  const doc = (emergencyId === "current"
    ? await Emergency.findOne({ ownerId: ctx.userId, state: { $in: ["created", "active"] } }).sort({ createdAt: -1 })
    : await Emergency.findOne({ _id: objectId(emergencyId, "Emergency"), ownerId: ctx.userId })) as any;
  if (!doc) throw new HttpError(404, "NOT_FOUND", "Emergency not found.");
  const recipients = await EmergencyRecipient.find({ emergencyId: doc._id }).select("recipientType channel state acknowledgedAt").limit(100).lean() as any[];
  const linked = await OrganizationRequest.find({ emergencyId: doc._id, requesterId: ctx.userId }).select("organizationId state source").limit(20).lean() as any[];
  const orgNames = linked.length ? await Organization.find({ _id: { $in: linked.map((l) => l.organizationId) } }).select("name orgType").lean() as any[] : [];
  const orgById = new Map(orgNames.map((o) => [String(o._id), o]));
  return success({
    id: String(doc._id), category: doc.category, state: doc.state, note: doc.note ?? null, escalationLevel: doc.escalationLevel, createdAt: doc.createdAt.toISOString(),
    reason: doc.cancellationReason ?? null,
    recipients: recipients.map((r) => ({ id: String(r._id), type: r.recipientType, channel: r.channel, state: r.state, acknowledgedAt: r.acknowledgedAt?.toISOString?.() ?? null })),
    triggerSource: doc.triggerSource ?? "manual",
    organizations: linked.map((l) => ({ requestId: String(l._id), organizationId: String(l.organizationId), name: orgById.get(String(l.organizationId))?.name ?? null, orgType: orgById.get(String(l.organizationId))?.orgType ?? null, state: l.state, automatic: l.source === "sos-auto" })),
    notice: "Alerts go to your trusted contacts and to organizations you pre-approved for SOS. HumanSafety does not dispatch emergency services.",
  }, ctx.requestId);
});
