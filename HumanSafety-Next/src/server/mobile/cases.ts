import "server-only";
import { HttpError } from "@/lib/errors";
import { AuditLog, CaseUpdate, EmergencyDetail, Organization, OrganizationMember, OrganizationRequest, User } from "@/server/db/models";
import { hasConsent } from "@/server/mobile/consent";
import { notifyUser } from "@/server/notifications/notify";
import { decryptSecret } from "@/server/security/mfa";
import type { OrgContext } from "@/server/mobile/org";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const SCOPES = ["identity", "contact", "location", "medical-details"] as const;
export const OPEN_STATES = ["submitted", "queued", "delivered", "acknowledged", "accepted", "in-progress"];
export const TERMINAL_STATES = ["completed", "declined", "cancelled", "expired"];

type CaseAction = { from: string[]; to: string; reason: "required" | "optional" | "none"; claim?: boolean; clear?: boolean; assigneeOnly?: boolean; label: string };
export const CASE_ACTIONS: Record<string, CaseAction> = {
  acknowledge: { from: ["submitted", "queued", "delivered"], to: "acknowledged", reason: "none", label: "Acknowledge receipt" },
  accept: { from: ["submitted", "queued", "delivered", "acknowledged"], to: "accepted", reason: "none", claim: true, label: "Accept and take the case" },
  decline: { from: ["submitted", "queued", "delivered", "acknowledged"], to: "declined", reason: "required", label: "Decline" },
  start: { from: ["accepted"], to: "in-progress", reason: "none", assigneeOnly: true, label: "Start / en route" },
  complete: { from: ["in-progress"], to: "completed", reason: "required", assigneeOnly: true, label: "Complete" },
  release: { from: ["accepted", "in-progress"], to: "acknowledged", reason: "required", clear: true, assigneeOnly: true, label: "Hand back to the team" },
};

const REQUESTER_MESSAGES: Record<string, (org: string) => string> = {
  accepted: (org) => `${org} accepted your request. This does not confirm that help has been dispatched or will arrive.`,
  "in-progress": (org) => `${org} has started working on your request.`,
  completed: (org) => `${org} marked your request as completed.`,
  declined: (org) => `${org} could not take your request. If you are in danger, contact local emergency services now.`,
};

const coarse = (value: number) => Math.round(value * 100) / 100; // about 1 km

/** What an organization member may see. Personal data is released only after acceptance and only within the scope the requester chose. */
export async function caseDetailDto(ctx: OrgContext, doc: any) {
  const accepted = ["accepted", "in-progress"].includes(doc.state);
  const mine = doc.assignedMemberId && String(doc.assignedMemberId) === String(ctx.member._id);
  const scope: string[] = doc.dataScope ?? [];
  const full = accepted && (mine || ctx.member.role === "admin");
  const requester = scope.includes("identity") || scope.includes("contact") ? await User.findById(doc.requesterId).select("displayName phone").lean() as any : null;

  let medical: unknown = null;
  if (full && scope.includes("medical-details")) {
    const detail = await EmergencyDetail.findOne({ userId: doc.requesterId }).select("+payloadEncrypted shareWithOrganizations").lean() as any;
    if (detail?.shareWithOrganizations && (await hasConsent(String(doc.requesterId), "medical-details-sharing"))) {
      try { medical = JSON.parse(decryptSecret(detail.payloadEncrypted)); } catch { medical = null; }
      await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "case.medical_details.viewed", resourceType: "organization-request", resourceId: String(doc._id), requestId: ctx.requestId, metadata: { organizationId: String(ctx.org._id) } });
    }
  }
  const snapshot = doc.locationSnapshot?.lat !== undefined ? doc.locationSnapshot : null;
  const updates = await CaseUpdate.find({ caseId: doc._id }).sort({ createdAt: 1 }).limit(100).lean() as any[];
  const assignee = doc.assignedMemberId ? await OrganizationMember.findById(doc.assignedMemberId).select("userId").lean() as any : null;
  const assigneeUser = assignee ? await User.findById(assignee.userId).select("displayName").lean() as any : null;

  return {
    id: String(doc._id), state: doc.state, createdAt: doc.createdAt.toISOString(), note: doc.note ?? null, dataScope: scope,
    requester: {
      name: full && scope.includes("identity") && requester ? requester.displayName : null,
      phone: full && scope.includes("contact") && requester ? requester.phone : null,
    },
    location: snapshot && scope.includes("location")
      ? (full ? { lat: snapshot.lat, lng: snapshot.lng, accuracy: snapshot.accuracy ?? null, capturedAt: snapshot.capturedAt?.toISOString?.() ?? null, precision: "exact" }
             : TERMINAL_STATES.includes(doc.state) ? null : { lat: coarse(snapshot.lat), lng: coarse(snapshot.lng), precision: "approximate" })
      : null,
    medical,
    assignedTo: assigneeUser?.displayName ?? null, assignedToMe: Boolean(mine),
    availableActions: Object.entries(CASE_ACTIONS).filter(([, a]) => a.from.includes(doc.state) && (!a.assigneeOnly || mine || ctx.member.role === "admin") && (!a.claim || !doc.assignedMemberId)).map(([key, a]) => ({ key, label: a.label, reason: a.reason })),
    updates: updates.map((u) => ({ id: String(u._id), kind: u.kind, actorType: u.actorType, fromState: u.fromState ?? null, toState: u.toState ?? null, note: u.note ?? null, etaMinutes: u.etaMinutes ?? null, visibleToRequester: u.visibleToRequester, at: u.createdAt.toISOString() })),
    disclaimer: "A platform request is not emergency-service dispatch.",
  };
}

export async function applyCaseAction(ctx: OrgContext, caseId: string, actionKey: string, body: { reason?: string; messageToRequester?: string }) {
  const action = Object.hasOwn(CASE_ACTIONS, actionKey) ? CASE_ACTIONS[actionKey] : undefined;
  if (!action) throw new HttpError(404, "ACTION_NOT_FOUND", "Unknown action.");
  if (action.reason === "required" && (!body.reason || body.reason.trim().length < 5)) throw new HttpError(422, "REASON_REQUIRED", "A reason of at least 5 characters is required.");

  const doc = await OrganizationRequest.findOne({ _id: caseId, organizationId: ctx.org._id }).lean() as any;
  if (!doc) throw new HttpError(404, "NOT_FOUND", "Case not found.");
  if (!action.from.includes(doc.state)) throw new HttpError(409, "INVALID_STATE", "This action is not available in the case's current state.");
  const isAdmin = ctx.member.role === "admin";
  if (action.assigneeOnly && !isAdmin && String(doc.assignedMemberId) !== String(ctx.member._id)) throw new HttpError(403, "NOT_ASSIGNED", "Only the assigned team member can do this.");
  if (action.claim && doc.assignedMemberId) throw new HttpError(409, "ALREADY_ASSIGNED", "Another team member already took this case.");

  const guard: Record<string, unknown> = { _id: caseId, organizationId: ctx.org._id, state: { $in: action.from } };
  if (action.claim) guard.assignedMemberId = null;
  if (action.assigneeOnly && !isAdmin) guard.assignedMemberId = ctx.member._id;

  const set: Record<string, unknown> = { state: action.to };
  if (action.claim) { set.assignedMemberId = ctx.member._id; set.assignedAt = new Date(); }
  if (action.clear) { set.assignedMemberId = null; set.assignedAt = null; }
  if (action.to === "completed") { set.outcome = body.reason; set.closedAt = new Date(); }
  if (action.to === "declined") set.closedAt = new Date();
  const updated = await OrganizationRequest.findOneAndUpdate(guard, { $set: set }, { new: true }).lean() as any;
  if (!updated) throw new HttpError(409, "INVALID_STATE", "The case changed while processing. Reload and try again.");

  await CaseUpdate.create({ caseId: doc._id, organizationId: ctx.org._id, actorType: "member", actorId: ctx.member._id, kind: "status", fromState: doc.state, toState: action.to, note: body.reason, visibleToRequester: true });
  if (body.messageToRequester?.trim()) await CaseUpdate.create({ caseId: doc._id, organizationId: ctx.org._id, actorType: "member", actorId: ctx.member._id, kind: "note", note: body.messageToRequester.trim(), visibleToRequester: true });
  if (ctx.org.orgType === "ambulance") {
    if (["accept", "start"].includes(actionKey)) await OrganizationMember.updateOne({ _id: ctx.member._id }, { $set: { availability: "busy" } });
    if (["complete", "release"].includes(actionKey)) await OrganizationMember.updateOne({ _id: ctx.member._id }, { $set: { availability: "available" } });
  }
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: `case.${actionKey}`, resourceType: "organization-request", resourceId: caseId, reason: body.reason, requestId: ctx.requestId, metadata: { organizationId: String(ctx.org._id), from: doc.state, to: action.to } });

  const message = REQUESTER_MESSAGES[action.to];
  if (message && actionKey !== "release") {
    const org = await Organization.findById(ctx.org._id).select("name").lean() as any;
    await notifyUser(String(doc.requesterId), { type: "case.update", title: "Update on your request", body: message(org?.name ?? "The organization"), data: { requestId: caseId, state: action.to }, pushBody: "There is an update on your request." });
  }
  return { id: caseId, state: action.to };
}
