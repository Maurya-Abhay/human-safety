import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { Emergency, EmergencyRecipient, User } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Alerts that trusted contacts of other people sent to me (last 7 days, newest first). Active ones are listed first. */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const since = new Date(Date.now() - 7 * 24 * 3600_000);
  const rows = await EmergencyRecipient.find({ recipientType: "user", recipientId: ctx.userId, createdAt: { $gte: since } }).sort({ createdAt: -1 }).limit(100).select("emergencyId state response channel acknowledgedAt").lean() as any[];
  const byEmergency = new Map<string, any>();
  for (const row of rows) { const key = String(row.emergencyId); const prior = byEmergency.get(key); if (!prior || row.channel === "in-app") byEmergency.set(key, row); }
  const emergencies = await Emergency.find({ _id: { $in: [...byEmergency.keys()] } }).select("ownerId category state createdAt lastLocationAt locationSnapshot triggerSource").lean() as any[];
  const owners = await User.find({ _id: { $in: emergencies.map((e) => e.ownerId) } }).select("displayName").lean() as any[];
  const ownerName = new Map(owners.map((o) => [String(o._id), o.displayName]));
  const items = emergencies.map((e) => {
    const row = byEmergency.get(String(e._id));
    return { emergencyId: String(e._id), recipientId: String(row._id), ownerName: ownerName.get(String(e.ownerId)) ?? "Someone", category: e.category, triggerSource: e.triggerSource ?? "manual", state: e.state, createdAt: e.createdAt.toISOString(), hasLocation: Boolean(e.locationSnapshot?.lat !== undefined) && ["created", "active"].includes(e.state), myResponse: row.response ?? null, acknowledgedAt: row.acknowledgedAt?.toISOString?.() ?? null };
  }).sort((a, b) => (Number(["created", "active"].includes(b.state)) - Number(["created", "active"].includes(a.state))) || b.createdAt.localeCompare(a.createdAt));
  return success({ items, notice: "HumanSafety does not dispatch emergency services. If someone is in danger, call your local emergency number." }, ctx.requestId);
});
