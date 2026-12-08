import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, Emergency, EmergencyRecipient, User } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * One alert as its recipient sees it. Only a person the owner alerted can read it. The latest position is returned only
 * while the emergency is active, because the owner chose to include it in the SOS; each read is audited.
 */
export const GET = route<{ emergencyId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const id = objectId((await params).emergencyId, "Emergency");
  const rows = await EmergencyRecipient.find({ emergencyId: id, recipientType: "user", recipientId: ctx.userId }).select("channel state response").lean() as any[];
  if (!rows.length) throw new HttpError(404, "NOT_FOUND", "Alert not found.");
  const emergency = await Emergency.findById(id).select("ownerId category note state createdAt lastLocationAt locationSnapshot triggerSource").lean() as any;
  if (!emergency) throw new HttpError(404, "NOT_FOUND", "Alert not found.");
  const owner = await User.findById(emergency.ownerId).select("displayName phone").lean() as any;
  const active = ["created", "active"].includes(emergency.state);
  const snap = emergency.locationSnapshot;
  const row = rows.find((r) => r.channel === "in-app") ?? rows[0];
  if (active && snap?.lat !== undefined) await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "emergency.location.read_by_contact", resourceType: "emergency", resourceId: String(id), requestId: ctx.requestId });
  return success({
    emergencyId: String(id), recipientId: String(row._id), ownerName: owner?.displayName ?? "Someone",
    ownerPhone: active ? owner?.phone ?? null : null,
    category: emergency.category, triggerSource: emergency.triggerSource ?? "manual", note: emergency.note ?? null, state: emergency.state, createdAt: emergency.createdAt.toISOString(),
    location: active && snap?.lat !== undefined ? { lat: snap.lat, lng: snap.lng, accuracy: snap.accuracy ?? null, capturedAt: snap.capturedAt?.toISOString?.() ?? null } : null,
    myResponse: rows.find((r) => r.response)?.response ?? null,
    notice: "HumanSafety does not dispatch emergency services. If someone is in danger, call your local emergency number.",
  }, ctx.requestId);
});
