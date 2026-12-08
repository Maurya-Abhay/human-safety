import "server-only";
import { z } from "zod";
import {
  AiConversation, AiMessage, Attachment, AuditLog, CheckIn, ConsentRecord, ContactSubmission, Device, DirectoryReport, Emergency, EmergencyRecipient,
  Family, FamilyInvitation, FamilyMember, CaseUpdate, Incident, OrganizationMember, PrivacyRequest, NotificationDelivery,
  NotificationOutbox, NotificationTemplate, Organization, OrganizationApplication, OrganizationRequest, PeerSupportReport, PeerSupportRequest, PeerSupportProfile, PeerSupportBlock, Payment, PaymentOrder,
  Refund, Session, StaffAccount, Subscription, SubscriptionPlan, SupportMessage, SupportTicket, TrustedContact, User,
} from "@/server/db/models";
import {
  AdminError, permittedActions, type ActionDef, type AdminContext, type Doc, type FieldDef, type FormField, type ResourceDef,
} from "@/server/admin/engine";
import { processRefund } from "@/server/admin/refunds";
import { anonymizeUser, deletionBlocker } from "@/server/admin/privacy";
import { orgTypeFromCategory } from "@/server/mobile/org";
import { notifyUser } from "@/server/notifications/notify";
import { env } from "@/lib/env";

const f = (key: string, label: string, type?: FieldDef["type"]): FieldDef => ({ key, label, type });
/** After-hook: tell the person an action by staff affects (in-app, plus push when configured). */
const tellPerson = (field: string, type: string, title: string, body: string) => async ({ doc, id }: { doc: Doc; id: string }) => {
  if (doc[field]) await notifyUser(String(doc[field]), { type, title, body, data: { id }, pushBody: "There is an update. Open the app to read it." });
};
const iso = (value: unknown) => (value instanceof Date ? value.toISOString() : null);
const ownerRef = { field: "ownerId", model: User, pick: "displayName", as: "ownerName" };
const userRef = (field: string, as: string) => ({ field, model: User, pick: "displayName", as });
const staffRef = (field: string, as: string) => ({ field, model: StaffAccount, pick: "name", as });

const STATUS_USER = ["active", "locked", "disabled", "deleted"];

/* ------------------------------------------------------------------ users */

const userActions: ActionDef[] = [
  {
    key: "suspend", label: "Suspend account", description: "Temporarily blocks sign-in and revokes every active session.",
    permission: "users.disable", from: ["active"], set: { status: "locked" }, reason: "required", tone: "danger",
    after: async ({ id }) => { await Session.updateMany({ accountId: id, accountType: "user", revokedAt: null }, { $set: { revokedAt: new Date() } }); },
  },
  {
    key: "disable", label: "Disable account", description: "Blocks sign-in and revokes every active session.",
    permission: "users.disable", from: ["active", "locked"], set: { status: "disabled" }, reason: "required", tone: "danger",
    after: async ({ id }) => { await Session.updateMany({ accountId: id, accountType: "user", revokedAt: null }, { $set: { revokedAt: new Date() } }); },
  },
  { key: "enable", label: "Restore access", description: "Allows the person to sign in again.", permission: "users.disable", from: ["disabled", "locked"], set: { status: "active" }, reason: "required" },
  {
    key: "revoke-sessions", label: "Revoke all sessions", description: "Signs the person out of every device. The account stays active.",
    permission: "users.write", from: ["active", "locked", "disabled"], reason: "required",
    after: async ({ id }) => { await Session.updateMany({ accountId: id, accountType: "user", revokedAt: null }, { $set: { revokedAt: new Date() } }); },
  },
  {
    key: "process-deletion", label: "Process deletion request", description: "Anonymises the profile and credentials and revokes sessions. Cannot be undone. Retention/legal review must be completed first.",
    permission: "users.delete", from: ["active", "locked", "disabled"], reason: "required", tone: "danger",
    guard: ({ id }) => deletionBlocker(id),
    run: async ({ id }) => { await anonymizeUser(id); },
  },
];

const users: ResourceDef = {
  key: "users", title: "Users", model: User, permission: "users.read", auditType: "user",
  searchFields: ["displayName", "phone", "email"],
  // Phone and email are stored normalized (E.164 / lowercase), so these searches use their indexes instead of scanning.
  indexedSearch: [
    { field: "phone", test: /^\+?\d[\d ]{3,}$/, normalize: (term) => `+${term.replace(/[^\d]/g, "")}` },
    { field: "email", test: /^[^\s@]+@[^\s@]*$/, normalize: (term) => term.toLowerCase() },
  ],
  
  filters: [{ key: "status", label: "Status", kind: "enum", options: STATUS_USER }],
  sortable: ["createdAt", "displayName", "status"], defaultSort: "createdAt", stateField: "status", dateField: "createdAt",
  columns: [f("displayName", "Name"), f("phone", "Phone", "phone"), f("status", "Status", "badge"), f("createdAt", "Joined", "datetime")],
  detail: [f("displayName", "Name"), f("phone", "Phone", "phone"), f("email", "Email", "email"), f("status", "Account status", "badge"), f("createdAt", "Joined", "datetime"), f("updatedAt", "Updated", "datetime")],
  actions: userActions,
  exportPermission: "users.export",
  update: { permission: "users.write", schema: z.object({ displayName: z.string().trim().min(2).max(80) }), fields: [{ key: "displayName", label: "Display name", kind: "text", required: true }] },
  sections: async (doc, ctx) => {
    const userId = doc._id;
    const now = new Date();
    const sections: { key: string; title: string; columns: FieldDef[]; rows: Doc[]; emptyText?: string }[] = [];

    const [activeSessions, emergencyCount, familyCount, checkInCount] = await Promise.all([
      ctx.granted.has("users.sessions.read")
        ? Session.countDocuments({ accountId: userId, accountType: "user", revokedAt: null, expiresAt: { $gt: now } })
        : Promise.resolve(null),
      ctx.granted.has("emergencies.read") ? Emergency.countDocuments({ ownerId: userId }) : Promise.resolve(null),
      ctx.granted.has("users.relationships.read") ? FamilyMember.countDocuments({ userId, state: "active" }) : Promise.resolve(null),
      ctx.granted.has("emergencies.read") ? CheckIn.countDocuments({ ownerId: userId }) : Promise.resolve(null),
    ]);
    const summaryRows: Doc[] = [];
    if (activeSessions !== null) summaryRows.push({ id: "sessions", metric: "Active sessions", value: activeSessions });
    if (emergencyCount !== null) summaryRows.push({ id: "emergencies", metric: "Emergency events (count only)", value: emergencyCount });
    if (familyCount !== null) summaryRows.push({ id: "families", metric: "Active family memberships", value: familyCount });
    if (checkInCount !== null) summaryRows.push({ id: "checkins", metric: "Safety check-ins (count only)", value: checkInCount });
    if (summaryRows.length) sections.push({ key: "summary", title: "Account overview", columns: [f("metric", "Metric"), f("value", "Value", "number")], rows: summaryRows });

    if (ctx.granted.has("users.relationships.read")) {
      const [memberships, incomingInvites, contacts] = await Promise.all([
        FamilyMember.find({ userId, state: "active" }).sort({ joinedAt: -1 }).limit(50).select("familyId role state joinedAt").lean() as Promise<Doc[]>,
        FamilyInvitation.find({ inviteeId: userId, state: "pending", expiresAt: { $gt: now } }).sort({ createdAt: -1 }).limit(25).select("familyId invitedBy inviteeId role state expiresAt createdAt").lean() as Promise<Doc[]>,
        TrustedContact.find({ ownerId: userId }).sort({ createdAt: -1 }).limit(100).select("name relationship state consent createdAt").lean() as Promise<Doc[]>,
      ]);

      const memberFamilyIds = [...new Set(memberships.map((item) => String(item.familyId)))];
      const allFamilyIds = [...new Set([...memberFamilyIds, ...incomingInvites.map((item) => String(item.familyId))])];
      const [familyDocs, familyMembers, outgoingInvites] = await Promise.all([
        allFamilyIds.length ? Family.find({ _id: { $in: allFamilyIds } }).select("name status").lean() as Promise<Doc[]> : Promise.resolve([]),
        memberFamilyIds.length ? FamilyMember.find({ familyId: { $in: memberFamilyIds }, state: "active" }).sort({ joinedAt: 1 }).limit(250).select("familyId userId role state joinedAt").lean() as Promise<Doc[]> : Promise.resolve([]),
        memberFamilyIds.length ? FamilyInvitation.find({ familyId: { $in: memberFamilyIds }, state: "pending", expiresAt: { $gt: now } }).sort({ createdAt: -1 }).limit(100).select("familyId invitedBy inviteeId role state expiresAt createdAt").lean() as Promise<Doc[]> : Promise.resolve([]),
      ]);

      const familyNames = new Map(familyDocs.map((family) => [String(family._id), String(family.name ?? "Family")]));
      const familyStatus = new Map(familyDocs.map((family) => [String(family._id), String(family.status ?? "unknown")]));
      const memberCounts = new Map<string, number>();
      for (const member of familyMembers) {
        const familyId = String(member.familyId);
        memberCounts.set(familyId, (memberCounts.get(familyId) ?? 0) + 1);
      }

      const familyRows: Doc[] = memberships.map((item) => ({
        id: `membership-${String(item._id)}`,
        family: familyNames.get(String(item.familyId)) ?? "Unavailable family",
        familyStatus: familyStatus.get(String(item.familyId)) ?? "unknown",
        role: item.role,
        state: item.state,
        memberCount: memberCounts.get(String(item.familyId)) ?? 0,
        joinedAt: iso(item.joinedAt),
      }));
      for (const item of incomingInvites) familyRows.push({
        id: `incoming-${String(item._id)}`,
        family: familyNames.get(String(item.familyId)) ?? "Unavailable family",
        familyStatus: familyStatus.get(String(item.familyId)) ?? "unknown",
        role: item.role,
        state: "invitation-pending",
        memberCount: null,
        joinedAt: null,
      });

      sections.push({
        key: "family-relationships",
        title: "Family memberships",
        columns: [f("family", "Family"), f("familyStatus", "Family status", "badge"), f("role", "Your role", "badge"), f("state", "Membership", "badge"), f("memberCount", "Active members", "number"), f("joinedAt", "Joined", "datetime")],
        rows: familyRows,
        emptyText: "No active family memberships or pending invitations.",
      });

      const memberUserIds = [...new Set(familyMembers.map((item) => String(item.userId)))];
      const invitationDocs = [...new Map([...incomingInvites, ...outgoingInvites].map((item) => [String(item._id), item])).values()];
      const relatedUserIds = [...new Set([
        ...memberUserIds,
        ...invitationDocs.map((item) => item.inviteeId ? String(item.inviteeId) : null).filter((value): value is string => Boolean(value)),
      ])];
      const relatedUsers = relatedUserIds.length
        ? await User.find({ _id: { $in: relatedUserIds } }).select("displayName").lean() as Doc[]
        : [];
      const memberNames = new Map(relatedUsers.map((person) => [String(person._id), String(person.displayName ?? "User")]));

      sections.push({
        key: "family-members",
        title: "Family members",
        columns: [f("family", "Family"), f("member", "Member"), f("role", "Role", "badge"), f("state", "Status", "badge"), f("joinedAt", "Joined", "datetime")],
        rows: familyMembers.map((item) => ({
          id: String(item._id),
          family: familyNames.get(String(item.familyId)) ?? "Unavailable family",
          member: memberNames.get(String(item.userId)) ?? "Unavailable user",
          role: item.role,
          state: item.state,
          joinedAt: iso(item.joinedAt),
        })),
        emptyText: "No active members are recorded for this user's families.",
      });

      sections.push({
        key: "family-invitations",
        title: "Family invitations",
        columns: [f("family", "Family"), f("invitee", "Invitee"), f("role", "Invited role", "badge"), f("direction", "Direction", "badge"), f("state", "Status", "badge"), f("expiresAt", "Expires", "datetime")],
        rows: invitationDocs.map((item) => ({
          id: String(item._id),
          family: familyNames.get(String(item.familyId)) ?? "Unavailable family",
          invitee: item.inviteeId ? memberNames.get(String(item.inviteeId)) ?? "Registered user" : "External invitee (details hidden)",
          role: item.role,
          direction: String(item.inviteeId ?? "") === String(userId) ? "Incoming" : "Outgoing",
          state: item.state,
          expiresAt: iso(item.expiresAt),
        })),
        emptyText: "No pending invitations for this user's families.",
      });

      sections.push({
        key: "trusted-contacts",
        title: "Trusted contacts",
        columns: [f("name", "Contact name"), f("relationship", "Relationship"), f("state", "Status", "badge"), f("consent", "Consent", "bool"), f("createdAt", "Added", "datetime")],
        rows: contacts.map((item) => ({ id: String(item._id), name: item.name, relationship: item.relationship, state: item.state, consent: item.consent, createdAt: iso(item.createdAt) })),
        emptyText: "No trusted contacts have been added. Contact phone numbers are intentionally not available in Admin.",
      });
    }

    if (ctx.granted.has("users.sessions.read")) {
      const [devices, sessions] = await Promise.all([
        Device.find({ userId }).sort({ lastSeenAt: -1 }).limit(50).select("platform label appVersion osVersion lastSeenAt revokedAt createdAt").lean() as Promise<Doc[]>,
        Session.find({ accountId: userId, accountType: "user" }).sort({ createdAt: -1 }).limit(50).select("deviceId lastSeenAt expiresAt revokedAt createdAt").lean() as Promise<Doc[]>,
      ]);
      sections.push({
        key: "devices",
        title: "Registered devices",
        columns: [f("platform", "Platform", "badge"), f("label", "Device"), f("appVersion", "App version"), f("osVersion", "OS version"), f("lastSeenAt", "Last seen", "datetime"), f("status", "Status", "badge")],
        rows: devices.map((item) => ({ id: String(item._id), platform: item.platform, label: item.label ?? "Unlabelled device", appVersion: item.appVersion ?? "—", osVersion: item.osVersion ?? "—", lastSeenAt: iso(item.lastSeenAt), status: item.revokedAt ? "revoked" : "registered" })),
        emptyText: "No registered devices.",
      });
      sections.push({
        key: "sessions",
        title: "Recent sessions (metadata only)",
        columns: [f("createdAt", "Created", "datetime"), f("lastSeenAt", "Last seen", "datetime"), f("expiresAt", "Expires", "datetime"), f("status", "Status", "badge")],
        rows: sessions.map((item) => ({ id: String(item._id), createdAt: iso(item.createdAt), lastSeenAt: iso(item.lastSeenAt), expiresAt: iso(item.expiresAt), status: item.revokedAt ? "revoked" : new Date(item.expiresAt).getTime() > now.getTime() ? "active" : "expired" })),
        emptyText: "No session history.",
      });
    }

    if (ctx.granted.has("organizations.read")) {
      const [memberships, applications] = await Promise.all([
        OrganizationMember.find({ userId, status: { $ne: "removed" } }).sort({ createdAt: -1 }).limit(50).select("organizationId role status availability createdAt").lean() as Promise<Doc[]>,
        OrganizationApplication.find({ applicantId: userId }).sort({ createdAt: -1 }).limit(50).select("organizationName category state createdAt decidedAt").lean() as Promise<Doc[]>,
      ]);
      const organizationIds = [...new Set(memberships.map((item) => String(item.organizationId)))];
      const organizations = organizationIds.length
        ? await Organization.find({ _id: { $in: organizationIds } }).select("name status").lean() as Doc[]
        : [];
      const orgNames = new Map(organizations.map((org) => [String(org._id), { name: String(org.name), status: String(org.status) }]));
      sections.push({
        key: "organization-memberships",
        title: "Organization accounts and roles",
        columns: [f("organization", "Organization"), f("role", "Role in organization", "badge"), f("status", "Access status", "badge"), f("availability", "Availability", "badge")],
        rows: memberships.map((member) => {
          const organization = orgNames.get(String(member.organizationId));
          return {
            id: String(member._id),
            organization: organization ? `${organization.name} (${organization.status})` : "Organization unavailable",
            role: member.role,
            status: member.status,
            availability: member.availability ?? "unknown",
          };
        }),
        emptyText: "This account has no organization operator role.",
      });
      sections.push({
        key: "organization-applications",
        title: "Organization applications",
        columns: [f("organizationName", "Applied organization"), f("category", "Category"), f("state", "Application status", "badge"), f("createdAt", "Submitted", "datetime"), f("decidedAt", "Decision date", "datetime")],
        rows: applications.map((application) => ({
          id: String(application._id),
          organizationName: application.organizationName,
          category: application.category,
          state: application.state,
          createdAt: iso(application.createdAt),
          decidedAt: iso(application.decidedAt),
        })),
        emptyText: "No organization applications are linked to this user account.",
      });
    }

    if (ctx.granted.has("users.privacy.read")) {
      const consents = await ConsentRecord.find({ userId }).sort({ createdAt: -1 }).limit(100).select("type version granted createdAt").lean() as Doc[];
      sections.push({
        key: "privacy-consents",
        title: "Privacy and consent history",
        columns: [f("type", "Consent type"), f("version", "Policy version"), f("granted", "Granted", "bool"), f("createdAt", "Recorded", "datetime")],
        rows: consents.map((item) => ({ id: String(item._id), type: item.type, version: item.version, granted: item.granted, createdAt: iso(item.createdAt) })),
        emptyText: "No consent records found.",
      });
    }

    if (ctx.granted.has("billing.read")) {
      const subscriptions = await Subscription.find({ userId }).sort({ createdAt: -1 }).limit(20).select("planId status currentPeriodStart currentPeriodEnd cancelledAt createdAt").lean() as Doc[];
      const planIds = [...new Set(subscriptions.map((item) => String(item.planId)))];
      const plans = planIds.length ? await SubscriptionPlan.find({ _id: { $in: planIds } }).select("name billingInterval currency").lean() as Doc[] : [];
      const planNames = new Map(plans.map((plan) => [String(plan._id), `${String(plan.name)} (${String(plan.billingInterval)})`]));
      sections.push({
        key: "subscriptions",
        title: "Subscription history",
        columns: [f("plan", "Plan"), f("status", "Status", "badge"), f("periodStart", "Period start", "datetime"), f("periodEnd", "Period end", "datetime"), f("cancelledAt", "Cancelled", "datetime")],
        rows: subscriptions.map((item) => ({ id: String(item._id), plan: planNames.get(String(item.planId)) ?? "Plan unavailable", status: item.status, periodStart: iso(item.currentPeriodStart), periodEnd: iso(item.currentPeriodEnd), cancelledAt: iso(item.cancelledAt) })),
        emptyText: "No subscription records.",
      });
    }

    return sections;
  },
};

/* ------------------------------------------------------- privacy requests */

const privacyRequests: ResourceDef = {
  key: "privacy-requests", title: "Privacy requests", model: PrivacyRequest, permission: "users.privacy.read", auditType: "privacy-request",
  searchFields: [], refs: [userRef("userId", "userName")],
  filters: [{ key: "type", label: "Type", kind: "enum", options: ["export", "deletion"] }, { key: "state", label: "State", kind: "enum", options: ["requested", "in-review", "ready", "completed", "rejected", "cancelled"] }],
  sortable: ["createdAt", "state"], defaultSort: "createdAt", stateField: "state", dateField: "createdAt",
  columns: [f("userName", "Person"), f("type", "Type", "badge"), f("state", "State", "badge"), f("createdAt", "Requested", "datetime")],
  detail: [f("userName", "Person"), f("type", "Type", "badge"), f("state", "State", "badge"), f("reason", "Person's note", "longtext"), f("reviewNote", "Review note", "longtext"), f("readyUntil", "Download available until", "datetime"), f("completedAt", "Completed", "datetime"), f("createdAt", "Requested", "datetime")],
  actions: [
    { key: "start-review", label: "Start review", description: "Marks the request as being reviewed for retention and legal holds.", permission: "users.delete", from: ["requested"], set: ({ staffId }) => ({ state: "in-review", reviewedBy: staffId }), reason: "none", guard: ({ doc }) => (doc.type === "deletion" ? null : "Export requests are fulfilled by the person directly.") },
    {
      key: "approve-deletion", label: "Approve and delete account", description: "Anonymises the account and signs the person out everywhere. Cannot be undone. Confirm retention and legal obligations first.",
      permission: "users.delete", from: ["requested", "in-review"], reason: "required", tone: "danger",
      guard: async ({ doc }) => (doc.type !== "deletion" ? "Only deletion requests can be approved." : deletionBlocker(String(doc.userId))),
      run: async ({ id, doc, staffId, reason }) => {
        const claimed = await PrivacyRequest.findOneAndUpdate({ _id: id, state: { $in: ["requested", "in-review"] } }, { $set: { state: "completed", completedAt: new Date(), reviewedBy: staffId, reviewNote: reason } });
        if (!claimed) throw new AdminError(409, "INVALID_STATE", "The request changed while processing.");
        await anonymizeUser(String(doc.userId));
      },
    },
    { key: "reject", label: "Reject request", description: "Declines the request. The reason is shown to the person.", permission: "users.delete", from: ["requested", "in-review"], set: ({ staffId, reason }) => ({ state: "rejected", reviewedBy: staffId, reviewNote: reason }), reason: "required", tone: "danger" },
  ],
};

/* ------------------------------------------------------------ emergencies */

const closeRecipients = async ({ id }: { id: string }) => {
  await EmergencyRecipient.updateMany({ emergencyId: id, state: { $in: ["queued", "sending"] } }, { $set: { state: "cancelled" } });
};

const emergencies: ResourceDef = {
  key: "emergencies", title: "Emergencies", model: Emergency, permission: "emergencies.read", auditType: "emergency",
  searchFields: [], refs: [ownerRef],
  filters: [
    { key: "state", label: "State", kind: "enum", options: ["created", "active", "cancelled", "closed"] },
    { key: "category", label: "Category", kind: "enum", options: ["medical", "accident", "personal-safety", "family", "vehicle", "unsafe", "other"] },
    { key: "ownerId", label: "Owner ID", kind: "id" },
  ],
  sortable: ["createdAt", "state", "escalationLevel"], defaultSort: "createdAt", stateField: "state", dateField: "createdAt",
  columns: [f("ownerName", "Person"), f("category", "Category", "badge"), f("state", "State", "badge"), f("escalationLevel", "Escalation", "number"), f("createdAt", "Created", "datetime")],
  detail: [f("ownerName", "Person"), f("category", "Category", "badge"), f("state", "State", "badge"), f("escalationLevel", "Escalation level", "number"), f("lastEscalatedAt", "Last escalated", "datetime"), f("cancellationReason", "Close/cancel reason", "longtext"), f("createdAt", "Created", "datetime")],
  actions: [
    { key: "cancel", label: "Cancel event", description: "Stops escalation and cancels unsent notifications. Use for false or duplicate alerts.", permission: "emergencies.write", from: ["created", "active"], set: ({ reason }) => ({ state: "cancelled", cancellationReason: reason, publicShareRevokedAt: new Date() }), reason: "required", tone: "danger", after: closeRecipients },
    { key: "close", label: "Close event", description: "Marks the event as resolved and stops escalation.", permission: "emergencies.write", from: ["created", "active"], set: ({ reason }) => ({ state: "closed", cancellationReason: reason, publicShareRevokedAt: new Date() }), reason: "required", after: closeRecipients },
    { key: "reopen", label: "Reopen event", description: "Returns a closed or cancelled event to active so escalation can resume.", permission: "emergencies.write", from: ["closed", "cancelled"], set: { state: "active" }, unset: ["cancellationReason"], reason: "required" },
  ],
  sections: async (doc) => {
    const rows = await EmergencyRecipient.find({ emergencyId: doc._id }).sort({ createdAt: 1 }).limit(100).select("recipientType channel state acknowledgedAt createdAt").lean() as Doc[];
    return [{
      key: "recipients", title: "Recipients and delivery",
      columns: [f("recipientType", "Recipient"), f("channel", "Channel"), f("state", "Delivery state", "badge"), f("acknowledgedAt", "Acknowledged", "datetime")],
      rows: rows.map((r) => ({ id: String(r._id), recipientType: r.recipientType, channel: r.channel, state: r.state, acknowledgedAt: iso(r.acknowledgedAt) })),
      emptyText: "No recipients were queued. A person with no consented contacts produces no notifications.",
    }];
  },
};

/* -------------------------------------------------------------- check-ins */

const checkIns: ResourceDef = {
  key: "check-ins", title: "Safety check-ins", model: CheckIn, permission: "emergencies.read", auditType: "check-in",
  searchFields: ["title"], refs: [ownerRef],
  filters: [{ key: "state", label: "State", kind: "enum", options: ["scheduled", "reminded", "completed", "overdue", "snoozed", "cancelled"] }],
  sortable: ["dueAt", "createdAt"], defaultSort: "dueAt", stateField: "state", dateField: "dueAt",
  columns: [f("title", "Check-in"), f("ownerName", "Person"), f("state", "State", "badge"), f("dueAt", "Due", "datetime"), f("graceMinutes", "Grace (min)", "number")],
  detail: [f("title", "Check-in"), f("ownerName", "Person"), f("state", "State", "badge"), f("dueAt", "Due", "datetime"), f("graceMinutes", "Grace (min)", "number"), f("completedAt", "Completed", "datetime")],
  actions: [{ key: "resolve", label: "Resolve manually", description: "Records that staff confirmed the person is safe or the check-in no longer applies. A missed check-in is not proof of an emergency.", permission: "emergencies.write", from: ["scheduled", "reminded", "overdue", "snoozed"], set: ({ staffId, reason }) => ({ state: "completed", completedAt: new Date(), resolution: { actorId: staffId, reason, at: new Date() } }), reason: "required" }],
};

/* ---------------------------------------------------------- organizations */

const organizations: ResourceDef = {
  key: "organizations", title: "Verified organizations", model: Organization, permission: "organizations.read", auditType: "organization",
  searchFields: ["name", "category"],
  filters: [{ key: "status", label: "Status", kind: "enum", options: ["pending", "verified", "suspended", "expired"] }],
  sortable: ["createdAt", "name"], defaultSort: "createdAt", stateField: "status", dateField: "createdAt",
  columns: [f("name", "Organization"), f("orgType", "Type", "badge"), f("status", "Status", "badge"), f("verifiedAt", "Verified", "datetime")],
  detail: [f("name", "Organization"), f("category", "Category"), f("orgType", "Operational type", "badge"), f("phone", "Public phone"), f("services", "Services", "list"), f("operatingHours", "Operating hours"), f("availability.state", "Reported availability", "badge"), f("address", "Address"), f("status", "Status", "badge"), f("verifiedAt", "Verified", "datetime"), f("createdAt", "Created", "datetime")],
  update: {
    permission: "organizations.review",
    schema: z.object({
      phone: z.string().trim().max(30).optional(),
      address: z.string().trim().min(5).max(500).optional(),
      services: z.array(z.string().trim().min(2).max(80)).max(30).optional(),
      operatingHours: z.string().trim().max(200).optional(),
      serviceRadiusKm: z.number().min(0).max(500).optional(),
    }).refine((value) => Object.keys(value).length > 0, "Provide at least one field to update."),
    fields: [
      { key: "phone", label: "Public phone", kind: "text" },
      { key: "address", label: "Public address", kind: "textarea" },
      { key: "services", label: "Services (one per line)", kind: "list" },
      { key: "operatingHours", label: "Operating hours", kind: "text" },
      { key: "serviceRadiusKm", label: "Service radius (km)", kind: "number" },
    ],
  },
  actions: [
    { key: "suspend", label: "Suspend verification", description: "Hides the organization from request routing. Verification never guarantees availability or response.", permission: "organizations.review", from: ["verified"], stateField: "status", set: { status: "suspended" }, reason: "required", tone: "danger" },
    { key: "reinstate", label: "Reinstate verification", description: "Restores a suspended organization.", permission: "organizations.review", from: ["suspended", "expired"], stateField: "status", set: () => ({ status: "verified", verifiedAt: new Date() }), reason: "required" },
    {
      key: "link-operator", label: "Link an operator account", description: "Gives an existing HumanSafety user operational access for this organization in the HumanSafety mobile app. The person must already have an active account.",
      permission: "organizations.review", from: ["verified"], stateField: "status", reason: "required",
      inputSchema: z.object({ phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/, "Use an international phone number, e.g. +919876543210."), role: z.enum(["admin", "operator"]).default("operator") }).passthrough() as unknown as z.ZodType<Record<string, unknown>>,
      inputFields: [{ key: "phone", label: "User's phone number", kind: "text", required: true }, { key: "role", label: "Role", kind: "select", options: ["operator", "admin"] }],
      run: async ({ id, input, staffId }) => {
        const person = await User.findOne({ phone: input.phone, status: "active" }).select("_id").lean() as { _id: unknown } | null;
        if (!person) throw new AdminError(404, "USER_NOT_FOUND", "No active HumanSafety account has this phone number.");
        await OrganizationMember.updateOne({ organizationId: id, userId: person._id }, { $set: { role: input.role ?? "operator", status: "active", linkedBy: staffId } }, { upsert: true });
      },
    },
  ],
  sections: async (doc) => {
    const members = await OrganizationMember.find({ organizationId: doc._id, status: { $ne: "removed" } }).limit(100).lean() as Doc[];
    const names = new Map((await User.find({ _id: { $in: members.map((m) => m.userId) } }).select("displayName").lean() as Doc[]).map((u) => [String(u._id), u.displayName as string]));
    return [{
      key: "members", title: "Linked operators", rowResource: "organization-members",
      columns: [f("name", "Person"), f("role", "Role", "badge"), f("state", "Status", "badge"), f("availability", "Availability", "badge")],
      rows: members.map((m) => ({ id: String(m._id), name: names.get(String(m.userId)) ?? "Unknown", role: m.role, state: m.status, availability: m.availability })),
      emptyText: "No operator accounts are linked yet. Use “Link an operator account”.",
    }];
  },
};

const organizationMembers: ResourceDef = {
  key: "organization-members", title: "Organization operators", model: OrganizationMember, permission: "organizations.read", auditType: "organization-member",
  searchFields: [], refs: [userRef("userId", "userName"), { field: "organizationId", model: Organization, pick: "name", as: "organizationName" }],
  filters: [{ key: "status", label: "Status", kind: "enum", options: ["active", "suspended", "removed"] }, { key: "role", label: "Role", kind: "enum", options: ["admin", "operator"] }],
  sortable: ["createdAt"], defaultSort: "createdAt", stateField: "status", dateField: "createdAt",
  columns: [f("userName", "Person"), f("organizationName", "Organization"), f("role", "Role", "badge"), f("status", "Status", "badge"), f("availability", "Availability", "badge")],
  detail: [f("userName", "Person"), f("organizationName", "Organization"), f("role", "Role", "badge"), f("status", "Status", "badge"), f("availability", "Availability", "badge"), f("createdAt", "Linked", "datetime")],
  actions: [
    { key: "suspend", label: "Suspend access", description: "Blocks operational access immediately. Open cases stay assigned until an organization admin hands them back.", permission: "organizations.review", from: ["active"], stateField: "status", set: { status: "suspended", availability: "offline" }, reason: "required", tone: "danger" },
    { key: "reinstate", label: "Reinstate access", description: "Restores operational access.", permission: "organizations.review", from: ["suspended"], stateField: "status", set: { status: "active" }, reason: "required" },
    { key: "remove", label: "Remove operator", description: "Ends the link between this person and the organization.", permission: "organizations.review", from: ["active", "suspended"], stateField: "status", set: { status: "removed", availability: "offline" }, reason: "required", tone: "danger" },
  ],
};

const directoryReports: ResourceDef = {
  key: "directory-reports", title: "Public directory reports", model: DirectoryReport, permission: "organizations.read", auditType: "directory-report",
  searchFields: ["description"], refs: [{ field: "organizationId", model: Organization, pick: "name", as: "organizationName" }],
  filters: [
    { key: "status", label: "Status", kind: "enum", options: ["new", "reviewed", "dismissed"], presets: { open: ["new"] } },
    { key: "reason", label: "Reason", kind: "enum", options: ["incorrect-contact", "incorrect-address", "closed-or-unavailable", "incorrect-services", "other"] },
    { key: "source", label: "Source", kind: "enum", options: ["humansafety", "openstreetmap"] },
  ],
  sortable: ["createdAt", "status"], defaultSort: "createdAt", stateField: "status", dateField: "createdAt",
  columns: [f("organizationName", "Organization"), f("externalName", "OSM listing"), f("source", "Source", "badge"), f("reason", "Reason", "badge"), f("status", "Status", "badge"), f("createdAt", "Reported", "datetime")],
  detail: [f("organizationName", "Organization"), f("source", "Source", "badge"), f("externalName", "OSM listing"), f("externalId", "OSM reference"), f("externalCategory", "OSM category", "badge"), f("reason", "Reason", "badge"), f("description", "Details", "longtext"), f("status", "Status", "badge"), f("reviewNote", "Review note", "longtext"), f("createdAt", "Reported", "datetime")],
  actions: [
    { key: "review", label: "Mark reviewed", description: "Records that the listing report was reviewed. Update or suspend the organization separately if needed.", permission: "organizations.review", from: ["new"], set: ({ reason }) => ({ status: "reviewed", reviewNote: reason, reviewedAt: new Date() }), reason: "required" },
    { key: "dismiss", label: "Dismiss report", description: "Closes the report without changing the organization listing.", permission: "organizations.review", from: ["new", "reviewed"], set: ({ reason }) => ({ status: "dismissed", reviewNote: reason, reviewedAt: new Date() }), reason: "required", tone: "danger" },
  ],
};

// Nearby community support monitoring. Coordinates, match points and any conversation content are never shown.
const peerSupportRequests: ResourceDef = {
  key: "peer-support-requests", title: "Support requests", model: PeerSupportRequest, permission: "incidents.read", auditType: "peer-support-request",
  searchFields: ["topic"],
  refs: [userRef("requesterId", "requesterName"), userRef("supporterId", "supporterName")],
  filters: [
    { key: "status", label: "Status", kind: "enum", options: ["pending", "accepted", "declined", "cancelled", "closed", "blocked", "expired"], presets: { open: ["pending", "accepted"] } },
    { key: "topic", label: "Topic", kind: "enum", options: ["emotional-support", "safety-planning", "practical-guidance"] },
  ],
  sortable: ["createdAt", "status"], defaultSort: "createdAt", stateField: "status", dateField: "createdAt",
  columns: [f("topic", "Topic", "badge"), f("status", "Status", "badge"), f("requesterName", "Requester"), f("supporterName", "Supporter"), f("createdAt", "Created", "datetime")],
  detail: [f("topic", "Topic", "badge"), f("status", "Status", "badge"), f("requesterName", "Requester"), f("supporterName", "Supporter"), f("acceptedAt", "Accepted", "datetime"), f("respondedAt", "Responded", "datetime"), f("expiresAt", "Expires", "datetime"), f("createdAt", "Created", "datetime")],
  actions: [
    { key: "cancel", label: "Cancel request", description: "Cancels this request so the supporter is no longer asked to respond. Use for abuse or safety concerns; the reason is audited.", permission: "incidents.moderate", from: ["pending", "accepted"], set: () => ({ status: "cancelled", requesterActive: false, supporterActive: false }), reason: "required", tone: "danger" },
  ],
};

const peerSupporters: ResourceDef = {
  key: "peer-supporters", title: "Supporters", model: PeerSupportProfile, permission: "incidents.read", auditType: "peer-supporter",
  searchFields: [], refs: [userRef("userId", "userName")],
  filters: [{ key: "available", label: "Available", kind: "enum", options: ["true", "false"], presets: { available: ["true"] } }],
  sortable: ["createdAt", "available"], defaultSort: "createdAt", dateField: "createdAt",
  columns: [f("userName", "Supporter"), f("available", "Available", "badge"), f("adultAttestedAt", "Adult attested", "datetime"), f("availableUntil", "Available until", "datetime")],
  detail: [f("userName", "Supporter"), f("available", "Available", "badge"), f("topics", "Topics"), f("adultAttestedAt", "Adult attested", "datetime"), f("availableUntil", "Available until", "datetime"), f("createdAt", "Joined", "datetime")],
  actions: [
    { key: "disable", label: "Turn availability off", description: "Stops this person receiving new requests. Supporters are community volunteers, not verified responders.", permission: "incidents.moderate", set: () => ({ available: false, availableUntil: null }), reason: "required", tone: "danger" },
  ],
};

const peerSupportBlocks: ResourceDef = {
  key: "peer-support-blocks", title: "Blocks", model: PeerSupportBlock, permission: "incidents.read", auditType: "peer-support-block",
  searchFields: [], refs: [userRef("blockerId", "blockerName"), userRef("blockedId", "blockedName")],
  filters: [], sortable: ["createdAt"], defaultSort: "createdAt", dateField: "createdAt",
  columns: [f("blockerName", "Blocked by"), f("blockedName", "Blocked user"), f("createdAt", "Created", "datetime")],
  detail: [f("blockerName", "Blocked by"), f("blockedName", "Blocked user"), f("createdAt", "Created", "datetime")],
  actions: [],
};

// Family groups: privacy-minimal moderation. No locations, member positions, journeys or messages are exposed here.
const families: ResourceDef = {
  key: "families", title: "Family groups", model: Family, permission: "families.read", auditType: "family",
  searchFields: ["name"],
  refs: [userRef("ownerId", "ownerName")],
  filters: [{ key: "status", label: "Status", kind: "enum", options: ["active", "suspended", "closed"], presets: { suspended: ["suspended"] } }],
  sortable: ["createdAt", "status"], defaultSort: "createdAt", stateField: "status", dateField: "createdAt",
  columns: [f("name", "Family"), f("ownerName", "Owner"), f("status", "Status", "badge"), f("createdAt", "Created", "datetime")],
  detail: [f("name", "Family"), f("ownerName", "Owner"), f("status", "Status", "badge"), f("suspensionReason", "Moderation note", "longtext"), f("createdAt", "Created", "datetime")],
  actions: [
    { key: "suspend", label: "Suspend family", description: "Stops family sharing and invitations for this group while it is investigated. Members keep their accounts. No location data is shown to staff.", permission: "families.moderate", from: ["active"], set: ({ reason }) => ({ status: "suspended", suspensionReason: reason }), reason: "required", tone: "danger" },
    { key: "reactivate", label: "Reactivate family", description: "Restores the family group.", permission: "families.moderate", from: ["suspended"], set: ({ reason }) => ({ status: "active", suspensionReason: reason }), reason: "required" },
  ],
};

const APPLICATION_OPEN = ["pending", "under-review", "changes-requested"];
async function releaseApplicationSlot(doc: Doc) {
  if (!doc.applicantId) return;
  const result = await User.updateOne(
    { _id: doc.applicantId, activeOrganizationApplicationCount: { $gt: 0 } },
    { $inc: { activeOrganizationApplicationCount: -1 } },
  );
  if (result.modifiedCount !== 1) console.error("Could not release organization application slot", String(doc._id));
}

const organizationApplications: ResourceDef = {
  key: "organization-applications", title: "Organization applications", model: OrganizationApplication, permission: "organizations.read", auditType: "organization-application",
  searchFields: ["organizationName", "contactName"],
  refs: [staffRef("assigneeId", "assigneeName")],
  filters: [
    { key: "state", label: "State", kind: "enum", options: ["pending", "under-review", "changes-requested", "approved", "rejected", "suspended"] },
    { key: "priority", label: "Priority", kind: "enum", options: ["low", "normal", "high"] },
  ],
  sortable: ["createdAt", "organizationName", "priority"], defaultSort: "createdAt", stateField: "state", dateField: "createdAt",
  columns: [f("organizationName", "Organization"), f("category", "Category"), f("contactName", "Contact"), f("priority", "Priority", "badge"), f("state", "State", "badge"), f("assigneeName", "Assigned reviewer"), f("createdAt", "Submitted", "datetime")],
  detail: [f("organizationName", "Organization"), f("category", "Category"), f("address", "Address"), f("services", "Services", "list"), f("contactName", "Contact person"), f("contactEmail", "Contact email"), f("contactPhone", "Contact phone"), f("declaration", "Declaration accepted", "bool"), f("state", "State", "badge"), f("priority", "Priority", "badge"), f("assigneeName", "Assigned reviewer"), f("reviewReason", "Last review note", "longtext"), f("createdAt", "Submitted", "datetime"), f("decidedAt", "Decision date", "datetime")],
  actions: [
    { key: "start-review", label: "Start review and assign to me", description: "Moves the application into review and records the current reviewer.", permission: "organizations.review", from: ["pending", "changes-requested"], set: ({ staffId }) => ({ state: "under-review", assigneeId: staffId }), reason: "none" },
    { key: "assign-to-me", label: "Assign to me", description: "Assigns an application already under review to the current reviewer.", permission: "organizations.review", from: ["under-review"], set: ({ staffId }) => ({ assigneeId: staffId }), reason: "required" },
    { key: "set-priority", label: "Set priority", description: "Sets the review priority for the application queue.", permission: "organizations.review", from: APPLICATION_OPEN, inputSchema: z.object({ priority: z.enum(["low", "normal", "high"]) }).passthrough() as unknown as z.ZodType<Record<string, unknown>>, inputFields: [{ key: "priority", label: "Review priority", kind: "select", options: ["low", "normal", "high"], required: true }], set: ({ input }) => ({ priority: input.priority }), reason: "required" },
    { key: "request-changes", label: "Request more information", description: "Asks the applicant for corrections. The note is kept in the history.", permission: "organizations.review", from: ["pending", "under-review"], set: ({ reason }) => ({ state: "changes-requested", reviewReason: reason }), reason: "required" },
    {
      key: "approve", label: "Approve and verify", description: "Creates a verified organization record and links an in-app applicant as its admin. Verification does not guarantee availability or response.",
      permission: "organizations.review", from: APPLICATION_OPEN, reason: "required",
      run: async ({ id, doc, reason }) => {
        const updated = await OrganizationApplication.findOneAndUpdate({ _id: id, state: { $in: APPLICATION_OPEN } }, { $set: { state: "approved", reviewReason: reason, decidedAt: new Date() } });
        if (!updated) throw new AdminError(409, "INVALID_STATE", "The application changed while processing.");
        const organization = await Organization.findOneAndUpdate(
          { applicationId: id },
          { $setOnInsert: { applicationId: id, name: doc.organizationName, category: doc.category, orgType: orgTypeFromCategory(doc.category), address: doc.address, status: "verified", verifiedAt: new Date() } },
          { upsert: true, new: true },
        );
        if (doc.applicantId && organization) {
          await OrganizationMember.updateOne(
            { organizationId: organization._id, userId: doc.applicantId },
            { $set: { role: "admin", status: "active" } },
            { upsert: true },
          );
        }
        await releaseApplicationSlot(doc);
      },
    },
    {
      key: "reject", label: "Reject", description: "Rejects the application with a recorded reason.",
      permission: "organizations.review", from: APPLICATION_OPEN, reason: "required", tone: "danger",
      run: async ({ id, doc, reason }) => {
        const updated = await OrganizationApplication.findOneAndUpdate(
          { _id: id, state: { $in: APPLICATION_OPEN } },
          { $set: { state: "rejected", reviewReason: reason, decidedAt: new Date() } },
        );
        if (!updated) throw new AdminError(409, "INVALID_STATE", "The application changed while processing.");
        await releaseApplicationSlot(doc);
      },
    },
  ],
  sections: async (doc, ctx) => {
    if (!ctx.granted.has("organizations.review")) return [];
    const attachments = await Attachment.find({ _id: { $in: doc.documentIds ?? [] }, resourceType: "organization-application", resourceId: doc._id })
      .select("_id filename contentType size createdAt").sort({ createdAt: 1 }).lean() as Doc[];
    return [{
      key: "documents", title: "Application documents",
      columns: [f("filename", "File"), f("contentType", "Type"), f("size", "Bytes", "number"), f("downloadUrl", "Download", "download")],
      rows: attachments.map((attachment) => ({
        id: String(attachment._id),
        filename: attachment.filename,
        contentType: attachment.contentType,
        size: attachment.size,
        downloadUrl: `/api/v1/admin/attachments/${attachment._id}`,
      })),
      emptyText: "No documents uploaded.",
    }];
  },
};

const organizationRequests: ResourceDef = {
  key: "organization-requests", title: "Organization requests", model: OrganizationRequest, permission: "organization-requests.read", auditType: "organization-request",
  searchFields: [], refs: [userRef("requesterId", "requesterName"), { field: "organizationId", model: Organization, pick: "name", as: "organizationName" }],
  filters: [{ key: "state", label: "State", kind: "enum", options: ["open", "submitted", "queued", "delivered", "acknowledged", "accepted", "declined", "in-progress", "completed", "cancelled", "expired", "delivery-failed"], presets: { open: ["submitted", "queued", "delivered", "acknowledged", "accepted", "in-progress"] } }],
  sortable: ["createdAt", "state"], defaultSort: "createdAt", stateField: "state", dateField: "createdAt",
  columns: [f("requesterName", "Requester"), f("organizationName", "Organization"), f("state", "State", "badge"), f("createdAt", "Created", "datetime")],
  detail: [f("requesterName", "Requester"), f("organizationName", "Organization"), f("state", "State", "badge"), f("dataScope", "Data shared", "list"), f("createdAt", "Created", "datetime")],
  actions: [
    { key: "cancel", label: "Cancel request", description: "Cancels the platform request. This does not contact any emergency service.", permission: "organizations.review", from: ["submitted", "queued", "delivered", "acknowledged", "accepted", "in-progress"], set: { state: "cancelled" }, reason: "required", tone: "danger", after: tellPerson("requesterId", "case.update", "Your request was cancelled", "A HumanSafety team member cancelled your request. If you are in danger, contact local emergency services now.") },
    { key: "expire", label: "Mark expired", description: "Closes a request that was never acknowledged.", permission: "organizations.review", from: ["submitted", "queued", "delivered", "delivery-failed"], set: { state: "expired" }, reason: "required" },
  ],
  sections: async (doc) => {
    const updates = await CaseUpdate.find({ caseId: doc._id }).sort({ createdAt: 1 }).limit(100).lean() as Doc[];
    return [{
      key: "timeline", title: "Case timeline", columns: [f("at", "When", "datetime"), f("actor", "By"), f("kind", "Event", "badge"), f("detail", "Status / timing", "text")],
      rows: updates.map((u) => ({ id: String(u._id), at: iso(u.createdAt), actor: u.actorType, kind: u.kind, detail: [u.fromState && u.toState ? `${u.fromState} → ${u.toState}` : u.toState, u.etaMinutes != null ? `ETA ${u.etaMinutes} min` : null].filter(Boolean).join(" · ") })),
      emptyText: "No timeline entries.",
    }];
  },
};

/* -------------------------------------------------------------- incidents */

const incidents: ResourceDef = {
  key: "incidents", title: "Incident reports", model: Incident, permission: "incidents.read", auditType: "incident",
  searchFields: ["category"], refs: [userRef("reporterId", "reporterName"), staffRef("assignedTo", "assigneeName")],
  filters: [
    { key: "status", label: "Status", kind: "enum", options: ["open", "submitted", "triage", "under-review", "more-information", "resolved", "dismissed", "appealed"], presets: { open: ["submitted", "triage", "under-review", "more-information", "appealed"] } },
    { key: "priority", label: "Priority", kind: "enum", options: ["low", "normal", "high", "critical"] },
  ],
  sortable: ["createdAt", "priority", "status"], defaultSort: "createdAt", stateField: "status", dateField: "createdAt",
  columns: [f("category", "Category"), f("priority", "Priority", "badge"), f("status", "Status", "badge"), f("assigneeName", "Assigned to"), f("createdAt", "Reported", "datetime")],
  detail: [f("category", "Category"), f("description", "Report", "longtext"), f("reporterName", "Reported by"), f("priority", "Priority", "badge"), f("status", "Status", "badge"), f("assigneeName", "Assigned to"), f("additionalInfo", "Additional information from reporter", "list"), f("resolutionReason", "Resolution", "longtext"), f("createdAt", "Reported", "datetime")],
  actions: [
    { key: "assign-to-me", label: "Assign to me", description: "Takes ownership and starts the review.", permission: "incidents.moderate", from: ["submitted", "triage", "more-information", "appealed"], set: ({ staffId }) => ({ status: "under-review", assignedTo: staffId }), reason: "none" },
    { key: "request-information", label: "Request information", description: "Asks the reporter for more detail.", permission: "incidents.moderate", from: ["triage", "under-review"], set: { status: "more-information" }, reason: "required", after: tellPerson("reporterId", "incident.info_requested", "More information needed", "A moderator asked for more detail about your report. Open the report to reply.") },
    { key: "escalate", label: "Escalate priority", description: "Marks the report critical for senior review.", permission: "incidents.moderate", from: ["submitted", "triage", "under-review", "more-information"], stateField: "status", set: { priority: "critical" }, reason: "required" },
    { key: "resolve", label: "Resolve", description: "Records the outcome.", permission: "incidents.moderate", from: ["under-review", "triage"], set: ({ reason }) => ({ status: "resolved", resolutionReason: reason, resolvedAt: new Date() }), reason: "required", after: tellPerson("reporterId", "incident.resolved", "Your report was resolved", "Your incident report has been reviewed and resolved.") },
    { key: "dismiss", label: "Dismiss", description: "Closes the report without action.", permission: "incidents.moderate", from: ["submitted", "triage", "under-review", "more-information"], set: ({ reason }) => ({ status: "dismissed", resolutionReason: reason, resolvedAt: new Date() }), reason: "required", tone: "danger", after: tellPerson("reporterId", "incident.dismissed", "Update on your report", "Your incident report was reviewed and closed.") },
  ],
  sections: async (doc, ctx) => {
    if (!ctx.granted.has("incidents.moderate")) return [];
    const attachments = await Attachment.find({ _id: { $in: doc.attachmentIds ?? [] }, resourceType: "incident", resourceId: doc._id })
      .select("_id filename contentType size createdAt").sort({ createdAt: 1 }).lean() as Doc[];
    return [{
      key: "attachments", title: "Incident attachments",
      columns: [f("filename", "File"), f("contentType", "Type"), f("size", "Bytes", "number"), f("downloadUrl", "Download", "download")],
      rows: attachments.map((attachment) => ({
        id: String(attachment._id),
        filename: attachment.filename,
        contentType: attachment.contentType,
        size: attachment.size,
        downloadUrl: `/api/v1/admin/attachments/${attachment._id}`,
      })),
      emptyText: "No attachments uploaded.",
    }];
  },
};

const peerSupportReports: ResourceDef = {
  key: "peer-support-reports", title: "Peer-support reports", model: PeerSupportReport, permission: "incidents.read", auditType: "peer-support-report",
  searchFields: ["category", "details"],
  refs: [userRef("reporterId", "reporterName"), userRef("reportedId", "reportedName"), staffRef("reviewedBy", "reviewerName")],
  filters: [
    { key: "status", label: "Status", kind: "enum", options: ["new", "reviewing", "resolved", "dismissed"], presets: { open: ["new", "reviewing"] } },
    { key: "category", label: "Category", kind: "enum", options: ["harassment", "unsafe-advice", "underage", "spam", "other"] },
  ],
  sortable: ["createdAt", "status"], defaultSort: "createdAt", stateField: "status", dateField: "createdAt",
  columns: [f("category", "Category"), f("status", "Status", "badge"), f("reporterName", "Reporter"), f("reportedName", "Reported user"), f("createdAt", "Reported", "datetime")],
  detail: [f("category", "Category"), f("details", "Details", "longtext"), f("reporterName", "Reporter"), f("reportedName", "Reported user"), f("requestId", "Related request"), f("status", "Status", "badge"), f("reviewerName", "Reviewed by"), f("resolutionReason", "Resolution", "longtext"), f("createdAt", "Reported", "datetime")],
  actions: [
    { key: "start-review", label: "Start review", description: "Assigns this report for moderator review.", permission: "incidents.moderate", from: ["new"], set: ({ staffId }) => ({ status: "reviewing", reviewedBy: staffId }), reason: "none" },
    { key: "resolve", label: "Resolve", description: "Records the moderation outcome.", permission: "incidents.moderate", from: ["new", "reviewing"], set: ({ staffId, reason }) => ({ status: "resolved", reviewedBy: staffId, resolutionReason: reason, resolvedAt: new Date() }), reason: "required" },
    { key: "dismiss", label: "Dismiss", description: "Closes the report without further action.", permission: "incidents.moderate", from: ["new", "reviewing"], set: ({ staffId, reason }) => ({ status: "dismissed", reviewedBy: staffId, resolutionReason: reason, resolvedAt: new Date() }), reason: "required", tone: "danger" },
  ],
};

/* ---------------------------------------------------------- notifications */

const notifications: ResourceDef = {
  key: "notifications", title: "Notification queue", model: NotificationOutbox, permission: "notifications.read", auditType: "notification",
  searchFields: ["templateKey"],
  filters: [{ key: "state", label: "State", kind: "enum", options: ["queued", "sending", "sent", "provider-delivered", "failed", "cancelled"] }, { key: "channel", label: "Channel", kind: "enum", options: ["push", "sms", "email", "voice", "in-app"] }],
  sortable: ["createdAt", "state", "attempts"], defaultSort: "createdAt", stateField: "state", dateField: "createdAt",
  columns: [f("templateKey", "Template"), f("channel", "Channel", "badge"), f("state", "State", "badge"), f("attempts", "Attempts", "number"), f("nextAttemptAt", "Next attempt", "datetime"), f("createdAt", "Queued", "datetime")],
  detail: [f("templateKey", "Template"), f("channel", "Channel", "badge"), f("state", "State", "badge"), f("attempts", "Attempts", "number"), f("providerId", "Provider reference"), f("nextAttemptAt", "Next attempt", "datetime"), f("createdAt", "Queued", "datetime")],
  actions: [
    { key: "retry", label: "Retry delivery", description: "Queues the message again. Delivery is only confirmed by the provider.", permission: "notifications.write", from: ["failed"], set: () => ({ state: "queued", nextAttemptAt: new Date() }), reason: "required" },
    { key: "cancel", label: "Cancel", description: "Stops further delivery attempts.", permission: "notifications.write", from: ["queued", "failed"], set: { state: "cancelled" }, reason: "required", tone: "danger" },
  ],
  sections: async (doc) => {
    const rows = await NotificationDelivery.find({ outboxId: doc._id }).sort({ createdAt: -1 }).limit(20).select("provider state attempts lastAttemptAt").lean() as Doc[];
    return [{ key: "deliveries", title: "Provider delivery history", columns: [f("provider", "Provider"), f("state", "State", "badge"), f("attempts", "Attempts", "number"), f("lastAttemptAt", "Last attempt", "datetime")], rows: rows.map((r) => ({ id: String(r._id), provider: r.provider, state: r.state, attempts: r.attempts, lastAttemptAt: iso(r.lastAttemptAt) })), emptyText: "No provider attempt has been recorded yet." }];
  },
};

const templateFields: FormField[] = [
  { key: "subject", label: "Subject", kind: "text" },
  { key: "body", label: "Body", kind: "textarea", required: true, help: "Do not include secrets. Variables use {{name}} syntax." },
  { key: "locale", label: "Locale", kind: "text" },
];
const notificationTemplates: ResourceDef = {
  key: "notification-templates", title: "Notification templates", model: NotificationTemplate, permission: "notifications.read", auditType: "notification-template",
  searchFields: ["key"], filters: [{ key: "state", label: "State", kind: "enum", options: ["draft", "active", "retired"] }, { key: "channel", label: "Channel", kind: "enum", options: ["push", "sms", "email", "voice", "in-app"] }],
  sortable: ["createdAt", "key"], defaultSort: "createdAt", stateField: "state",
  columns: [f("key", "Key"), f("channel", "Channel", "badge"), f("locale", "Locale"), f("state", "State", "badge"), f("version", "Version", "number")],
  detail: [f("key", "Key"), f("channel", "Channel", "badge"), f("locale", "Locale"), f("subject", "Subject"), f("body", "Body", "longtext"), f("state", "State", "badge"), f("version", "Version", "number")],
  create: {
    permission: "notifications.write",
    schema: z.object({ key: z.string().regex(/^[a-z0-9][a-z0-9._-]{2,79}$/, "Key must be 3-80 lowercase letters, digits, dot, dash or underscore."), channel: z.enum(["push", "sms", "email", "in-app"]), subject: z.string().trim().max(200).optional(), body: z.string().trim().min(1).max(5000), locale: z.string().trim().max(10).optional() }),
    fields: [{ key: "key", label: "Key", kind: "text", required: true }, { key: "channel", label: "Channel", kind: "select", options: ["push", "sms", "email", "in-app"], required: true }, ...templateFields],
  },
  update: { permission: "notifications.write", schema: z.object({ subject: z.string().trim().max(200).optional(), body: z.string().trim().min(1).max(5000), locale: z.string().trim().max(10).optional() }), fields: templateFields, guard: (doc) => (doc.state === "draft" ? null : "Only draft templates can be edited. Retire this one and create a new version.") },
  actions: [
    { key: "activate", label: "Activate", description: "Makes the template available to the notification service.", permission: "notifications.write", from: ["draft"], set: { state: "active" }, reason: "optional" },
    { key: "retire", label: "Retire", description: "Stops the template from being used.", permission: "notifications.write", from: ["active"], set: { state: "retired" }, reason: "required", tone: "danger" },
  ],
};

/* --------------------------------------------------------------------- AI */

const aiActivity: ResourceDef = {
  key: "ai-activity", title: "AI activity", model: AiConversation, permission: "ai.metrics.read", auditType: "ai-conversation",
  searchFields: [], refs: [ownerRef],
  filters: [{ key: "state", label: "State", kind: "enum", options: ["active", "deleted"] }],
  sortable: ["createdAt"], defaultSort: "createdAt", stateField: "state", dateField: "createdAt",
  columns: [f("ownerName", "Person"), f("provider", "Provider"), f("state", "State", "badge"), f("retentionUntil", "Retained until", "datetime"), f("createdAt", "Started", "datetime")],
  detail: [f("ownerName", "Person"), f("provider", "Provider"), f("state", "State", "badge"), f("retentionUntil", "Retained until", "datetime"), f("createdAt", "Started", "datetime")],
  sections: async (doc) => {
    const [total, flagged] = await Promise.all([AiMessage.countDocuments({ conversationId: doc._id }), AiMessage.countDocuments({ conversationId: doc._id, safetyCode: { $ne: "standard" } })]);
    return [{ key: "usage", title: "Usage (message content is not shown to staff)", columns: [f("metric", "Metric"), f("value", "Value", "number")], rows: [{ id: "t", metric: "Messages", value: total }, { id: "f", metric: "Flagged by safety policy", value: flagged }] }];
  },
};

/* ------------------------------------------------------------------ billing */

const planFields: FormField[] = [
  { key: "name", label: "Plan name", kind: "text", required: true },
  { key: "amountPaise", label: "Price (paise)", kind: "number", required: true, help: "Smallest currency unit, e.g. 4900 = ₹49.00." },
  { key: "currency", label: "Currency", kind: "text", required: true },
  { key: "billingInterval", label: "Billing interval", kind: "select", options: ["pending", "one-time", "day", "week", "month", "year"], required: true },
  { key: "subscriptionCycles", label: "Number of cycles", kind: "number" },
  { key: "razorpayPlanId", label: "Razorpay plan ID", kind: "text", help: "Required only for recurring subscriptions." },
  { key: "benefits", label: "Benefits (one per line)", kind: "list" },
];
const planSchema = z.object({
  name: z.string().trim().min(2).max(80),
  amountPaise: z.number().int().min(0).max(100_000_000),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Currency must be a 3-letter code."),
  billingInterval: z.enum(["pending", "one-time", "day", "week", "month", "year"]),
  subscriptionCycles: z.number().int().min(1).max(120).optional(),
  razorpayPlanId: z.string().trim().min(3).max(100).optional(),
  benefits: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
});

const plans: ResourceDef = {
  key: "plans", title: "VIP plans", model: SubscriptionPlan, permission: "billing.read", auditType: "plan",
  searchFields: ["name"], filters: [{ key: "active", label: "Active", kind: "bool" }],
  sortable: ["createdAt", "name", "amountPaise"], defaultSort: "createdAt", stateField: "active",
  columns: [f("name", "Plan"), f("amountPaise", "Price", "money"), f("currency", "Currency"), f("billingInterval", "Interval", "badge"), f("active", "Active", "bool")],
  detail: [f("name", "Plan"), f("amountPaise", "Price", "money"), f("currency", "Currency"), f("billingInterval", "Billing interval", "badge"), f("subscriptionCycles", "Cycles", "number"), f("razorpayPlanId", "Razorpay plan ID"), f("benefits", "Benefits", "list"), f("active", "Active (checkout open)", "bool")],
  create: { permission: "billing.write", schema: planSchema, fields: planFields },
  update: {
    permission: "billing.write", schema: planSchema, fields: planFields,
    guard: (doc, input) => (doc.active && (input.amountPaise !== doc.amountPaise || input.currency !== doc.currency || input.billingInterval !== doc.billingInterval) ? "Deactivate the plan before changing its price, currency or interval." : null),
  },
  actions: [
    {
      key: "activate", label: "Open checkout", description: "Makes a fully configured plan purchasable in the app.", permission: "billing.write", from: [false], set: { active: true }, reason: "required",
      guard: ({ doc }) => {
        if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return "Configure Razorpay payment credentials before opening checkout.";
        if (doc.billingInterval === "pending" || !(doc.amountPaise > 0) || !(doc.benefits?.length > 0)) return "Set a price above zero, a billing interval and at least one benefit before opening checkout.";
        if (doc.billingInterval !== "one-time" && (!doc.razorpayPlanId || !(doc.subscriptionCycles >= 1 && doc.subscriptionCycles <= 120))) return "Configure the Razorpay plan ID and 1–120 billing cycles before opening recurring checkout.";
        return null;
      },
    },
    { key: "deactivate", label: "Close checkout", description: "Stops new purchases. Existing entitlements are unaffected.", permission: "billing.write", from: [true], set: { active: false }, reason: "required", tone: "danger" },
  ],
};

const payments: ResourceDef = {
  key: "payments", title: "Payments", model: Payment, permission: "billing.read", auditType: "payment",
  searchFields: ["razorpayPaymentId"], refs: [userRef("userId", "userName")],
  filters: [{ key: "status", label: "Status", kind: "enum", options: ["created", "authorized", "captured", "failed", "refunded"] }],
  sortable: ["createdAt", "amountPaise"], defaultSort: "createdAt", stateField: "status", dateField: "createdAt",
  columns: [f("razorpayPaymentId", "Provider payment"), f("userName", "Customer"), f("amountPaise", "Amount", "money"), f("status", "Status", "badge"), f("createdAt", "Created", "datetime")],
  detail: [f("razorpayPaymentId", "Provider payment"), f("userName", "Customer"), f("amountPaise", "Amount", "money"), f("currency", "Currency"), f("status", "Status", "badge"), f("createdAt", "Created", "datetime")],
  exportPermission: "billing.write",
  sections: async (doc) => {
    const [order, refunds] = await Promise.all([PaymentOrder.findById(doc.orderId).select("razorpayOrderId status amountPaise").lean() as Promise<Doc | null>, Refund.find({ paymentId: doc._id }).sort({ createdAt: -1 }).limit(20).lean() as Promise<Doc[]>]);
    return [
      { key: "order", title: "Order", columns: [f("razorpayOrderId", "Provider order"), f("status", "Status", "badge"), f("amountPaise", "Amount", "money")], rows: order ? [{ id: String(order._id), razorpayOrderId: order.razorpayOrderId, status: order.status, amountPaise: order.amountPaise }] : [] },
      { key: "refunds", title: "Refunds", columns: [f("amountPaise", "Amount", "money"), f("state", "State", "badge"), f("createdAt", "Requested", "datetime")], rows: refunds.map((r) => ({ id: String(r._id), amountPaise: r.amountPaise, state: r.state, createdAt: iso(r.createdAt) })), emptyText: "No refunds for this payment." },
    ];
  },
};

const subscriptions: ResourceDef = {
  key: "subscriptions", title: "Subscriptions", model: Subscription, permission: "billing.read", auditType: "subscription",
  searchFields: ["razorpaySubscriptionId"], refs: [userRef("userId", "userName"), { field: "planId", model: SubscriptionPlan, pick: "name", as: "planName" }],
  filters: [{ key: "status", label: "Status", kind: "enum", options: ["created", "authenticated", "active", "pending", "halted", "cancelled", "completed", "expired"] }],
  sortable: ["createdAt", "status"], defaultSort: "createdAt", stateField: "status", dateField: "createdAt",
  columns: [f("userName", "Customer"), f("planName", "Plan"), f("status", "Status", "badge"), f("currentPeriodEnd", "Period ends", "datetime"), f("createdAt", "Created", "datetime")],
  detail: [f("userName", "Customer"), f("planName", "Plan"), f("razorpaySubscriptionId", "Provider subscription"), f("status", "Status", "badge"), f("currentPeriodStart", "Period start", "datetime"), f("currentPeriodEnd", "Period end", "datetime"), f("cancelledAt", "Cancelled", "datetime")],
};

const refunds: ResourceDef = {
  key: "refunds", title: "Refunds", model: Refund, permission: "billing.read", auditType: "refund",
  searchFields: ["razorpayRefundId"],
  filters: [{ key: "state", label: "State", kind: "enum", options: ["requested", "pending", "processed", "failed", "rejected"] }],
  sortable: ["createdAt", "amountPaise"], defaultSort: "createdAt", stateField: "state", dateField: "createdAt",
  columns: [f("amountPaise", "Amount", "money"), f("state", "State", "badge"), f("reason", "Customer reason"), f("createdAt", "Requested", "datetime")],
  detail: [f("amountPaise", "Amount", "money"), f("state", "State", "badge"), f("reason", "Customer reason", "longtext"), f("razorpayRefundId", "Provider refund"), f("reviewNote", "Review note", "longtext"), f("reviewedAt", "Reviewed", "datetime"), f("createdAt", "Requested", "datetime")],
  actions: [
    {
      key: "process", label: "Approve and refund", description: "Sends the refund to Razorpay. Final status is confirmed by the provider webhook.", permission: "billing.write", from: ["requested"], reason: "required",
      inputSchema: z.object({ amountPaise: z.number().int().positive().optional() }).passthrough() as unknown as z.ZodType<Record<string, unknown>>,
      inputFields: [{ key: "amountPaise", label: "Partial amount (paise, optional)", kind: "number", help: "Leave empty to refund the full requested amount." }],
      run: processRefund,
    },
    { key: "reject", label: "Reject request", description: "Declines the refund with a recorded reason.", permission: "billing.write", from: ["requested"], set: ({ staffId, reason }) => ({ state: "rejected", reviewedBy: staffId, reviewedAt: new Date(), reviewNote: reason }), reason: "required", tone: "danger" },
  ],
};

/* ---------------------------------------------------------------- support */

const supportTickets: ResourceDef = {
  key: "support-tickets", title: "Support tickets", model: SupportTicket, permission: "support.read", auditType: "support-ticket",
  searchFields: ["subject"], refs: [userRef("requesterId", "requesterName"), staffRef("assigneeId", "assigneeName")],
  filters: [{ key: "status", label: "Status", kind: "enum", options: ["open", "assigned", "resolved", "closed"], presets: { open: ["open", "assigned"] } }, { key: "priority", label: "Priority", kind: "enum", options: ["low", "normal", "high"] }, { key: "unassigned", label: "Unassigned", kind: "bool", whereTrue: { assigneeId: null }, whereFalse: { assigneeId: { $ne: null } } }],
  sortable: ["createdAt", "priority", "status"], defaultSort: "createdAt", stateField: "status", dateField: "createdAt",
  columns: [f("subject", "Subject"), f("requesterName", "Requester"), f("priority", "Priority", "badge"), f("status", "Status", "badge"), f("assigneeName", "Assigned to"), f("createdAt", "Opened", "datetime")],
  detail: [f("subject", "Subject"), f("category", "Category"), f("requesterName", "Requester"), f("priority", "Priority", "badge"), f("status", "Status", "badge"), f("assigneeName", "Assigned to"), f("createdAt", "Opened", "datetime"), f("closedAt", "Closed", "datetime")],
  actions: [
    { key: "assign-to-me", label: "Assign to me", description: "Takes ownership of the ticket.", permission: "support.write", from: ["open", "assigned"], set: ({ staffId }) => ({ status: "assigned", assigneeId: staffId }), reason: "none" },
    { key: "resolve", label: "Mark resolved", description: "Marks the issue as resolved.", permission: "support.write", from: ["open", "assigned"], set: { status: "resolved" }, reason: "required", after: tellPerson("requesterId", "support.resolved", "Your support ticket was resolved", "Reply on the ticket if you still need help.") },
    { key: "close", label: "Close ticket", description: "Closes the ticket permanently.", permission: "support.write", from: ["resolved"], set: () => ({ status: "closed", closedAt: new Date() }), reason: "optional" },
    {
      key: "reopen", label: "Reopen", description: "Returns the ticket to the open queue.", permission: "support.write",
      from: ["resolved", "closed"], reason: "required",
      guard: ({ doc }) => doc.contentPurgeStartedAt || doc.contentPurgedAt ? "The ticket conversation has expired. Create a new ticket instead." : null,
      run: async ({ id }) => {
        const reopened = await SupportTicket.findOneAndUpdate(
          { _id: id, status: { $in: ["resolved", "closed"] }, contentPurgeStartedAt: { $exists: false }, contentPurgedAt: { $exists: false } },
          { $set: { status: "open" }, $unset: { closedAt: "" } },
          { new: true },
        );
        if (!reopened) throw new AdminError(409, "INVALID_STATE", "The ticket conversation has expired. Create a new ticket instead.");
      },
    },
  ],
  sections: async (doc) => {
    const messages = await SupportMessage.find({ ticketId: doc._id }).sort({ createdAt: 1 }).limit(200).lean() as Doc[];
    return [{
      key: "thread", title: "Conversation", kind: "thread",
      columns: [f("createdAt", "When", "datetime"), f("author", "From"), f("visibility", "Visibility", "badge"), f("body", "Message", "longtext")],
      rows: messages.map((m) => ({ id: String(m._id), createdAt: iso(m.createdAt), author: m.authorType === "staff" ? "Staff" : "Customer", visibility: m.visibility, body: m.body })),
      composeEndpoint: `/api/v1/admin/support/tickets/${String(doc._id)}/messages`,
      composeVisibility: ["public", "internal"],
      emptyText: "No messages yet.",
    }];
  },
};

const contactMessages: ResourceDef = {
  key: "contact-messages", title: "Contact inbox", model: ContactSubmission, permission: "contact-messages.read", auditType: "contact-message",
  searchFields: ["name", "subject"],
  filters: [{ key: "status", label: "Status", kind: "enum", options: ["new", "reviewed", "closed"] }],
  sortable: ["createdAt", "status"], defaultSort: "createdAt", stateField: "status", dateField: "createdAt",
  columns: [f("name", "Name"), f("subject", "Subject"), f("status", "Status", "badge"), f("createdAt", "Received", "datetime")],
  detail: [f("name", "Name"), f("emailOrPhone", "Contact"), f("subject", "Subject"), f("message", "Message", "longtext"), f("consent", "Consented to be contacted", "bool"), f("status", "Status", "badge"), f("createdAt", "Received", "datetime")],
  actions: [
    { key: "mark-reviewed", label: "Mark reviewed", description: "Marks the message as read and triaged.", permission: "contact-messages.write", from: ["new"], set: { status: "reviewed" }, reason: "none" },
    { key: "close", label: "Close", description: "Closes the message.", permission: "contact-messages.write", from: ["new", "reviewed"], set: { status: "closed" }, reason: "none" },
  ],
};

/* -------------------------------------------------------- audit & security */

const auditLogs: ResourceDef = {
  key: "audit-logs", title: "Audit log", model: AuditLog, permission: "audit.read", auditType: "audit-log",
  searchFields: ["action"], refs: [staffRef("actorId", "actorName")],
  filters: [{ key: "actorType", label: "Actor", kind: "enum", options: ["user", "staff", "system"] }, { key: "resourceType", label: "Resource type", kind: "text" }],
  sortable: ["createdAt", "action"], defaultSort: "createdAt", dateField: "createdAt",
  columns: [f("createdAt", "When", "datetime"), f("action", "Action"), f("actorName", "Staff"), f("actorType", "Actor type", "badge"), f("resourceType", "Resource"), f("resourceId", "Resource ID", "id")],
  detail: [f("createdAt", "When", "datetime"), f("action", "Action"), f("actorName", "Staff"), f("actorType", "Actor type", "badge"), f("resourceType", "Resource"), f("resourceId", "Resource ID", "id"), f("reason", "Reason", "longtext"), f("requestId", "Request ID"), f("metadata", "Details", "json")],
  exportPermission: "audit.export",
};

const securityEvents: ResourceDef = {
  ...auditLogs, key: "security-events", title: "Security events", permission: "security.read", auditType: "security-event",
  baseFilter: { action: { $regex: "^(auth|security|admin|staff)\\." } }, exportPermission: undefined,
};

/* ------------------------------------------------------------------- staff */

const revokeStaffSessions = async ({ id }: { id: string }) => { await Session.updateMany({ accountId: id, accountType: "staff", revokedAt: null }, { $set: { revokedAt: new Date() } }); };
const lastAdministratorGuard = async ({ doc, id, staffId }: { doc: Doc; id: string; staffId: string }) => {
  if (id === staffId) return "You cannot change your own account here. Ask another Administrator.";
  if (doc.role === "Administrator" && (await StaffAccount.countDocuments({ role: "Administrator", status: "active", _id: { $ne: id } })) === 0) return "This is the last active Administrator. Create or reactivate another Administrator first.";
  return null;
};

const staff: ResourceDef = {
  key: "staff", title: "Staff accounts", model: StaffAccount, permission: "staff.read", auditType: "staff",
  searchFields: ["name", "email"],
  filters: [{ key: "role", label: "Role", kind: "enum", options: ["Administrator", "Support", "Organization Reviewer", "Moderator"] }, { key: "status", label: "Status", kind: "enum", options: ["invited", "active", "suspended"] }],
  sortable: ["createdAt", "name", "role"], defaultSort: "createdAt", stateField: "status", dateField: "createdAt",
  columns: [f("name", "Name"), f("email", "Email"), f("role", "Role", "badge"), f("status", "Status", "badge"), f("invitationPending", "Invitation pending", "bool"), f("mfaEnabled", "MFA on", "bool"), f("createdAt", "Created", "datetime")],
  detail: [f("name", "Name"), f("email", "Email"), f("role", "Role", "badge"), f("status", "Status", "badge"), f("invitationPending", "Invitation pending", "bool"), f("mfaRequired", "MFA required", "bool"), f("mfaEnabled", "MFA enrolled", "bool"), f("permissions", "Extra permissions", "list"), f("createdAt", "Created", "datetime")],
  actions: [
    { key: "suspend", label: "Suspend account", description: "Blocks sign-in and revokes all sessions.", permission: "staff.write", from: ["active"], set: { status: "suspended" }, reason: "required", tone: "danger", guard: lastAdministratorGuard, after: revokeStaffSessions },
    { key: "reactivate", label: "Reactivate account", description: "Allows the staff member to sign in again.", permission: "staff.write", from: ["suspended"], set: { status: "active" }, reason: "required" },
    { key: "revoke-sessions", label: "Revoke sessions", description: "Signs the staff member out everywhere.", permission: "staff.write", reason: "required", after: revokeStaffSessions },
    {
      key: "reset-mfa", label: "Reset MFA", description: "Removes the authenticator and recovery codes. The person must enrol again at next sign-in. Use when a device is lost.",
      permission: "staff.write", reason: "required", tone: "danger",
      guard: ({ id, staffId }) => (id === staffId ? "Use the Security page to manage your own MFA." : null),
      set: { mfaEnabled: false, recoveryCodeHashes: [], mfaRequired: true }, unset: ["mfaSecretEncrypted"], after: revokeStaffSessions,
    },
  ],
};

/* --------------------------------------------------------------- registry */

export const resources: Record<string, ResourceDef> = Object.fromEntries(
  [users, privacyRequests, staff, emergencies, checkIns, families, peerSupportRequests, peerSupporters, peerSupportBlocks, organizations, organizationMembers, directoryReports, organizationApplications, organizationRequests, incidents, peerSupportReports, notifications, notificationTemplates, aiActivity, plans, payments, subscriptions, refunds, supportTickets, contactMessages, auditLogs, securityEvents].map((def) => [def.key, def]),
);

export function getResource(key: string) {
  const def = Object.hasOwn(resources, key) ? resources[key] : undefined;
  if (!def) throw new AdminError(404, "NOT_FOUND", "Unknown resource.");
  return def;
}

/** Adds the permitted, currently-available actions of `resource` to each section row (rows carry `id` + `state`). */
export async function resolveRowActions(resource: string, ctx: AdminContext, rows: Doc[]) {
  const def = getResource(resource);
  for (const row of rows) {
    const probe: Doc = def.stateField ? { [def.stateField]: row.state } : {};
    row.actions = permittedActions(def, ctx, probe).filter((action) => action.available).map(({ key, label, reason, tone, description }) => ({ resource, key, label, reason, tone, description }));
  }
}
