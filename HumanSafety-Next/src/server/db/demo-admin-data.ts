import type { Model } from "mongoose";
import { Types } from "mongoose";
import {
  AiConversation, AiMessage, AuditLog, CaseUpdate, CheckIn, ContactSubmission, Emergency,
  EmergencyRecipient, Family, FamilyMember, Incident, LocationShare, NotificationDelivery,
  NotificationOutbox, NotificationTemplate, Organization, OrganizationApplication,
  OrganizationMember, OrganizationRequest, Payment, PaymentOrder, PrivacyRequest, Refund,
  StaffAccount, Subscription, SubscriptionPlan, SupportMessage, SupportTicket, TrustedContact, User,
} from "@/server/db/models";

type DemoRecord = Record<string, unknown> & { _id: Types.ObjectId };
type DemoSeedGroup = {
  name: string;
  documents: DemoRecord[];
  upsert: (document: DemoRecord) => Promise<boolean>;
};

const id = (number: number) => new Types.ObjectId(`7e000000000000000000${number.toString(16).padStart(4, "0")}`);

function group(name: string, model: Model<DemoRecord>, documents: DemoRecord[]): DemoSeedGroup {
  return {
    name,
    documents,
    upsert: async (document) => {
      const result = await model.updateOne(
        { _id: document._id },
        { $setOnInsert: document },
        { upsert: true, timestamps: false },
      );
      return result.upsertedCount === 1;
    },
  };
}

export function createDemoAdminData(passwordHash: string, now = new Date()): DemoSeedGroup[] {
  const record = (number: number, fields: Record<string, unknown>): DemoRecord => ({
    _id: id(number),
    createdAt: now,
    updatedAt: now,
    ...fields,
  });
  const userOne = id(1);
  const userTwo = id(2);
  const family = id(20);
  const emergency = id(40);
  const organization = id(70);
  const orgRequest = id(81);
  const outbox = id(100);
  const conversation = id(110);
  const plan = id(120);
  const order = id(121);
  const payment = id(122);
  const ticket = id(130);

  const make = (modelName: string, model: Model<DemoRecord>, documents: DemoRecord[]) => group(modelName, model, documents);

  return [
    make("Users", User, [
      record(1, { displayName: "Aarav Demo", phone: "+12025550101", email: "aarav@demo.invalid", passwordHash, status: "active", vipActive: true }),
      record(2, { displayName: "Maya Demo", phone: "+12025550102", email: "maya@demo.invalid", passwordHash, status: "active", vipActive: false }),
    ]),
    make("Privacy requests", PrivacyRequest, [
      record(10, { userId: userTwo, type: "export", state: "requested", reason: "Synthetic demo privacy export request." }),
    ]),
    make("Staff accounts", StaffAccount, [
      record(11, { email: "support@demo.invalid", name: "Demo Support (suspended)", passwordHash, role: "Support", permissions: [], mfaRequired: true, mfaEnabled: false, status: "suspended" }),
    ]),
    make("Families", Family, [
      record(20, { name: "Demo Family", ownerId: userOne, status: "active" }),
    ]),
    make("Family members", FamilyMember, [
      record(21, { familyId: family, userId: userOne, role: "owner", state: "active", joinedAt: now }),
      record(22, { familyId: family, userId: userTwo, role: "member", state: "active", joinedAt: now }),
    ]),
    make("Trusted contacts", TrustedContact, [
      record(30, { ownerId: userOne, contactUserId: userTwo, name: "Maya Demo", relationship: "family", state: "active", consent: true }),
    ]),
    make("Emergencies", Emergency, [
      record(40, { ownerId: userOne, category: "personal-safety", note: "SYNTHETIC DEMO RECORD - no real emergency.", state: "closed", idempotencyKey: "demo-emergency-001", escalationLevel: 0, resolvedAt: now }),
    ]),
    make("Emergency recipients", EmergencyRecipient, [
      record(41, { emergencyId: emergency, recipientType: "user", recipientId: userTwo, channel: "in-app", state: "cancelled" }),
    ]),
    make("Location shares", LocationShare, [
      record(50, { ownerId: userOne, recipientIds: [userTwo], purpose: "Demo-only location sharing", consentVersion: "demo-v1", precision: "approximate", expiresAt: new Date(now.getTime() + 2 * 86_400_000), state: "stopped", revokedAt: now }),
    ]),
    make("Check-ins", CheckIn, [
      record(60, { ownerId: userOne, title: "Demo evening check-in", dueAt: now, graceMinutes: 15, state: "completed", completedAt: now }),
    ]),
    make("Organizations", Organization, [
      record(70, { name: "Demo Community Clinic (not verified)", category: "hospital", orgType: "hospital", address: "100 Example Street, Demo City", phone: "+12025550103", services: ["First aid"], operatingHours: "Demo hours", serviceRadiusKm: 10, availability: { state: "unknown", note: "Synthetic demo record; not an operational service.", updatedAt: now }, status: "pending" }),
    ]),
    make("Organization operators", OrganizationMember, [
      record(71, { organizationId: organization, userId: userTwo, role: "operator", status: "active", availability: "offline" }),
    ]),
    make("Organization applications", OrganizationApplication, [
      record(80, { organizationName: "Demo Ambulance Group", category: "ambulance", contactName: "Demo Applicant", contactEmail: "applicant@demo.invalid", contactPhone: "+12025550104", address: "200 Example Avenue, Demo City", services: ["Non-emergency transport"], declaration: true, state: "under-review" }),
    ]),
    make("Organization requests", OrganizationRequest, [
      record(81, { requesterId: userOne, organizationId: organization, dataScope: ["first-name", "approximate-location"], note: "SYNTHETIC DEMO request.", state: "completed", outcome: "Demo request completed.", idempotencyKey: "demo-org-request-001", closedAt: now }),
    ]),
    make("Case updates", CaseUpdate, [
      record(82, { caseId: orgRequest, organizationId: organization, actorType: "system", kind: "created", toState: "submitted", note: "Synthetic demo timeline entry.", visibleToRequester: true }),
      record(83, { caseId: orgRequest, organizationId: organization, actorType: "member", actorId: userTwo, kind: "status", fromState: "in-progress", toState: "completed", note: "Demo workflow complete.", visibleToRequester: true }),
    ]),
    make("Incidents", Incident, [
      record(90, { reporterId: userOne, category: "service-feedback", description: "SYNTHETIC DEMO RECORD - this is not a real incident.", status: "triage", priority: "normal", additionalInfo: [{ text: "Demo-only follow-up detail.", at: now }] }),
    ]),
    make("Notification queue", NotificationOutbox, [
      record(100, { idempotencyKey: "demo-notification-001", channel: "in-app", recipientHash: "demo-only", recipientEncrypted: "demo-only-not-a-recipient", messageEncrypted: "demo-only-not-a-message", templateKey: "demo.preview", state: "cancelled", attempts: 0 }),
    ]),
    make("Notification delivery", NotificationDelivery, [
      record(101, { outboxId: outbox, provider: "demo", providerId: "demo-delivery-001", state: "failed", attempts: 1, lastAttemptAt: now }),
    ]),
    make("Notification templates", NotificationTemplate, [
      record(102, { key: "demo.preview", channel: "in-app", locale: "en", subject: "Demo preview", body: "Synthetic preview only. This template is not sent by the demo seeder.", state: "draft", version: 1 }),
    ]),
    make("AI activity", AiConversation, [
      record(110, { ownerId: userOne, title: "Demo safety guidance conversation", state: "active", provider: "disabled", retentionUntil: new Date(now.getTime() + 30 * 86_400_000) }),
    ]),
    make("AI messages", AiMessage, [
      record(111, { conversationId: conversation, role: "user", redactedContent: "Synthetic demo message; no real user content.", safetyCode: "standard", providerUsage: {} }),
      record(112, { conversationId: conversation, role: "assistant", redactedContent: "Synthetic demo response; no AI provider was called.", safetyCode: "standard", providerUsage: {} }),
    ]),
    make("VIP plans", SubscriptionPlan, [
      record(120, { name: "Demo plan (not purchasable)", amountPaise: 0, currency: "INR", billingInterval: "pending", benefits: [], active: false }),
    ]),
    make("Payment orders", PaymentOrder, [
      record(121, { userId: userOne, planId: plan, razorpayOrderId: "order_demo_preview_001", amountPaise: 0, currency: "INR", receipt: "demo-preview-001", status: "failed" }),
    ]),
    make("Payments", Payment, [
      record(122, { orderId: order, userId: userOne, razorpayPaymentId: "pay_demo_preview_001", amountPaise: 0, currency: "INR", status: "failed" }),
    ]),
    make("Subscriptions", Subscription, [
      record(123, { userId: userOne, planId: plan, razorpaySubscriptionId: "sub_demo_preview_001", status: "expired" }),
    ]),
    make("Refunds", Refund, [
      record(124, { paymentId: payment, razorpayRefundId: "rfnd_demo_preview_001", amountPaise: 0, reason: "Synthetic demo record; not a provider transaction.", state: "processed", actorId: userOne }),
    ]),
    make("Support tickets", SupportTicket, [
      record(130, { requesterId: userTwo, category: "account", subject: "DEMO: How do I update my profile?", status: "closed", priority: "normal", closedAt: now }),
    ]),
    make("Support messages", SupportMessage, [
      record(131, { ticketId: ticket, authorType: "user", authorId: userTwo, visibility: "public", body: "Synthetic demo support message. No reply is expected." }),
      record(132, { ticketId: ticket, authorType: "staff", authorId: id(11), visibility: "internal", body: "Demo-only internal note; no staff action is pending." }),
    ]),
    make("Contact inbox", ContactSubmission, [
      record(140, { name: "Demo Visitor", emailOrPhone: "visitor@demo.invalid", subject: "DEMO: Website question", message: "Synthetic contact message for testing the admin inbox.", consent: true, status: "new" }),
    ]),
    make("Audit logs", AuditLog, [
      record(150, { actorType: "system", action: "admin.demo.seeded", resourceType: "demo", resourceId: "demo-fixtures", reason: "Synthetic demo seed.", requestId: "demo-seed-001", metadata: { synthetic: true } }),
    ]),
    make("Security events", AuditLog, [
      record(151, { actorType: "system", action: "security.demo.preview", resourceType: "demo-security-event", resourceId: "demo-fixtures", reason: "Synthetic demo event; not a real security incident.", requestId: "demo-seed-001", metadata: { synthetic: true } }),
    ]),
  ];
}
