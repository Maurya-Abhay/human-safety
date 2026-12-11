import mongoose, { Schema } from "mongoose";

const baseOptions = { timestamps: true, strict: true };

const userSchema = new Schema({
  phone: { type: String, required: true, unique: true, trim: true },
  email: { type: String, sparse: true, unique: true, lowercase: true, trim: true },
  displayName: { type: String, required: true, trim: true },
  avatarFileId: { type: String, select: false },
  avatarUrl: { type: String, select: false },
  avatarContentType: { type: String, enum: ["image/jpeg", "image/png", "image/webp"] },
  avatarUpdatedAt: { type: Date },
  passwordHash: { type: String, required: true, select: false },
  activeOrganizationApplicationCount: { type: Number, min: 0, default: 0, select: false },
  status: { type: String, enum: ["active", "locked", "disabled", "deleted"], default: "active", index: true },
  vipActive: { type: Boolean, default: false },
}, baseOptions);
userSchema.index({ createdAt: -1, _id: -1 }); // default admin list order

const staffSchema = new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String, required: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ["Administrator", "Support", "Organization Reviewer", "Moderator"], required: true },
  permissions: [{ type: String }],
  mustChangePassword: { type: Boolean, default: false },
  mfaRequired: { type: Boolean, default: true },
  mfaEnabled: { type: Boolean, default: false },
  mfaSecretEncrypted: { type: String, select: false },
  recoveryCodeHashes: [{ type: String, select: false }],
  status: { type: String, enum: ["invited", "active", "suspended"], default: "active" },
  invitationPending: { type: Boolean, default: false, index: true },
}, baseOptions);

const sessionSchema = new Schema({
  tokenHash: { type: String, required: true, unique: true, select: false },
  accountId: { type: Schema.Types.ObjectId, required: true, index: true },
  accountType: { type: String, enum: ["user", "staff"], required: true },
  deviceId: { type: Schema.Types.ObjectId, default: null, index: true },
  lastSeenAt: { type: Date },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  revokedAt: { type: Date, default: null },
  userAgent: { type: String },
  ipHash: { type: String },
}, baseOptions);

const adminPasswordResetSchema = new Schema({
  staffId: { type: Schema.Types.ObjectId, required: true, index: true },
  tokenHash: { type: String, required: true, unique: true, select: false },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  usedAt: { type: Date, default: null },
}, baseOptions);
adminPasswordResetSchema.index({ staffId: 1, usedAt: 1, createdAt: -1 });

const otpSchema = new Schema({
  target: { type: String, required: true, index: true },
  userId: { type: Schema.Types.ObjectId, default: null, index: true },
  otpHash: { type: String, required: true, select: false },
  purpose: { type: String, enum: ["register", "login", "reset", "email", "phone-change"], required: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  attempts: { type: Number, default: 0 },
  consumedAt: { type: Date, default: null },
  proofHash: { type: String, select: false },
  proofExpiresAt: { type: Date, default: null },
  proofUsedAt: { type: Date, default: null },
}, baseOptions);

const auditSchema = new Schema({
  actorId: { type: Schema.Types.ObjectId, default: null },
  actorType: { type: String, enum: ["user", "staff", "system"], required: true },
  action: { type: String, required: true, index: true },
  resourceType: { type: String, required: true },
  resourceId: { type: String, default: null },
  reason: { type: String },
  requestId: { type: String, index: true },
  ipHash: { type: String },
  metadata: { type: Schema.Types.Mixed, default: {} },
}, baseOptions);
auditSchema.index({ createdAt: -1, actorId: 1, resourceType: 1 });

const familySchema = new Schema({
  name: { type: String, required: true },
  ownerId: { type: Schema.Types.ObjectId, required: true, index: true },
  status: { type: String, enum: ["active", "suspended", "closed"], default: "active" },
  suspensionReason: { type: String, maxlength: 1000 },
}, baseOptions);

const familyMemberSchema = new Schema({
  familyId: { type: Schema.Types.ObjectId, required: true, index: true },
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  role: { type: String, enum: ["owner", "admin", "member"], default: "member" },
  state: { type: String, enum: ["active", "removed", "left"], default: "active" },
  familyAlertPreferences: {
    sos: { type: Boolean, default: false },
    checkIns: { type: Boolean, default: false },
  },
  joinedAt: { type: Date, default: Date.now },
}, baseOptions);
familyMemberSchema.index({ familyId: 1, userId: 1 }, { unique: true, partialFilterExpression: { state: "active" } });

const familyInvitationSchema = new Schema({
  familyId: { type: Schema.Types.ObjectId, required: true, index: true },
  invitedBy: { type: Schema.Types.ObjectId, required: true },
  inviteeId: { type: Schema.Types.ObjectId, default: null, index: true },
  inviteePhoneHash: { type: String, required: true, select: false },
  role: { type: String, enum: ["admin", "member"], default: "member" },
  state: { type: String, enum: ["pending", "accepted", "declined", "revoked", "expired"], default: "pending", index: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  respondedAt: Date,
}, baseOptions);
familyInvitationSchema.index({ familyId: 1, inviteePhoneHash: 1, state: 1 });

// Single-use join code shown as a link or QR code. Only the SHA-256 hash is stored; joining never grants location access.
const familyInviteLinkSchema = new Schema({
  familyId: { type: Schema.Types.ObjectId, required: true, index: true },
  createdBy: { type: Schema.Types.ObjectId, required: true },
  tokenHash: { type: String, required: true, unique: true, select: false },
  state: { type: String, enum: ["active", "used", "revoked"], default: "active", index: true },
  usedBy: { type: Schema.Types.ObjectId, default: null },
  usedAt: Date,
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 86400 } },
}, baseOptions);

const familyLocationShareSchema = new Schema({
  familyId: { type: Schema.Types.ObjectId, required: true, index: true },
  ownerId: { type: Schema.Types.ObjectId, required: true, index: true },
  recipientIds: [{ type: Schema.Types.ObjectId }],
  consentVersion: { type: String, required: true, maxlength: 40 },
  precision: { type: String, enum: ["approximate", "precise"], default: "approximate" },
  state: { type: String, enum: ["active", "paused", "stopped", "expired"], default: "active", index: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 60 * 60 * 24 * 90 } },
  latestPoint: {
    _id: false,
    lat: Number,
    lng: Number,
    accuracy: Number,
    capturedAt: Date,
  },
  revokedAt: Date,
}, baseOptions);
familyLocationShareSchema.index({ familyId: 1, recipientIds: 1, state: 1, expiresAt: 1 });
familyLocationShareSchema.index({ ownerId: 1, state: 1 });

const familyLocationAccessLogSchema = new Schema({
  familyId: { type: Schema.Types.ObjectId, required: true, index: true },
  shareId: { type: Schema.Types.ObjectId, required: true, index: true },
  ownerId: { type: Schema.Types.ObjectId, required: true },
  viewerId: { type: Schema.Types.ObjectId, required: true, index: true },
  accessedAt: { type: Date, required: true, default: Date.now, index: { expireAfterSeconds: 60 * 60 * 24 * 90 } },
}, baseOptions);

const familySafePlaceSchema = new Schema({
  familyId: { type: Schema.Types.ObjectId, required: true, index: true },
  ownerId: { type: Schema.Types.ObjectId, required: true, index: true },
  recipientIds: [{ type: Schema.Types.ObjectId }],
  name: { type: String, required: true, maxlength: 100 },
  consentVersion: { type: String, required: true, maxlength: 40 },
  category: { type: String, enum: ["home", "work", "school", "other"], required: true },
  precision: { type: String, enum: ["approximate", "precise"], default: "approximate" },
  lat: { type: Number, required: true, min: -90, max: 90 },
  lng: { type: Number, required: true, min: -180, max: 180 },
  radiusMeters: { type: Number, required: true, min: 50, max: 5000, default: 200 },
  insideState: { type: Boolean },
  lastTransitionAt: Date,
  state: { type: String, enum: ["active", "removed"], default: "active", index: true },
}, baseOptions);
familySafePlaceSchema.index({ familyId: 1, recipientIds: 1, state: 1 });

const familySafePlaceAccessLogSchema = new Schema({
  familyId: { type: Schema.Types.ObjectId, required: true, index: true },
  safePlaceId: { type: Schema.Types.ObjectId, required: true, index: true },
  ownerId: { type: Schema.Types.ObjectId, required: true },
  viewerId: { type: Schema.Types.ObjectId, required: true, index: true },
  accessedAt: { type: Date, required: true, default: Date.now, index: { expireAfterSeconds: 60 * 60 * 24 * 90 } },
}, baseOptions);

const familyJourneySchema = new Schema({
  familyId: { type: Schema.Types.ObjectId, required: true, index: true },
  ownerId: { type: Schema.Types.ObjectId, required: true, index: true },
  recipientIds: [{ type: Schema.Types.ObjectId }],
  consentVersion: { type: String, required: true, maxlength: 40 },
  destination: { type: String, required: true, maxlength: 160 },
  etaAt: { type: Date, required: true },
  precision: { type: String, enum: ["approximate", "precise"], default: "approximate" },
  state: { type: String, enum: ["active", "completed", "cancelled", "expired"], default: "active", index: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 60 * 60 * 24 * 90 } },
  latestPoint: {
    _id: false,
    lat: Number,
    lng: Number,
    accuracy: Number,
    capturedAt: Date,
  },
  completedAt: Date,
}, baseOptions);
familyJourneySchema.index({ familyId: 1, recipientIds: 1, state: 1, expiresAt: 1 });
familyJourneySchema.index({ ownerId: 1, state: 1 });

const familyJourneyAccessLogSchema = new Schema({
  familyId: { type: Schema.Types.ObjectId, required: true, index: true },
  journeyId: { type: Schema.Types.ObjectId, required: true, index: true },
  ownerId: { type: Schema.Types.ObjectId, required: true },
  viewerId: { type: Schema.Types.ObjectId, required: true, index: true },
  accessedAt: { type: Date, required: true, default: Date.now, index: { expireAfterSeconds: 60 * 60 * 24 * 90 } },
}, baseOptions);

const emergencySchema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, required: true, index: true },
  category: { type: String, enum: ["medical", "accident", "personal-safety", "family", "vehicle", "unsafe", "other"], required: true },
  note: { type: String, maxlength: 2000 },
  state: { type: String, enum: ["created", "active", "cancelled", "closed"], default: "created", index: true },
  idempotencyKey: { type: String, required: true },
  locationSnapshot: { lat: Number, lng: Number, accuracy: Number, capturedAt: Date },
  triggerSource: { type: String, enum: ["manual", "hardware", "crash", "fall", "check-in"], default: "manual" },
  lastLocationAt: { type: Date, default: null },
  // A bearer link is stored only as a SHA-256 hash. The plaintext token is sent once to consenting contacts.
  publicShareTokenHash: { type: String, default: null, select: false },
  publicShareAdditionalTokens: { type: [{ _id: false, hash: { type: String, required: true }, expiresAt: { type: Date, required: true } }], default: [], select: false },
  publicShareExpiresAt: { type: Date, default: null },
  publicShareRevokedAt: { type: Date, default: null },
  organizationDispatch: { requested: { type: Number, default: 0 }, skipped: { type: String } },
  cancellationReason: String,
  resolvedAt: Date,
  escalationLevel: { type: Number, min: 0, max: 2, default: 0 },
  lastEscalatedAt: { type: Date, default: null },
}, baseOptions);
emergencySchema.index({ ownerId: 1, idempotencyKey: 1 }, { unique: true });
emergencySchema.index({ state: 1, createdAt: -1 });
emergencySchema.index({ publicShareTokenHash: 1 }, { sparse: true, unique: true });
emergencySchema.index({ "publicShareAdditionalTokens.hash": 1 });

const emergencyRecipientSchema = new Schema({
  emergencyId: { type: Schema.Types.ObjectId, required: true, index: true },
  recipientType: { type: String, enum: ["user", "external"], required: true },
  recipientId: { type: Schema.Types.ObjectId, default: null },
  trustedContactId: { type: Schema.Types.ObjectId, default: null, index: true },
  channel: { type: String, enum: ["push", "sms", "email", "in-app", "voice"], required: true },
  destinationHash: { type: String, select: false },
  state: { type: String, enum: ["queued", "sending", "sent", "provider-delivered", "acknowledged", "failed", "cancelled", "expired"], default: "queued" },
  providerId: String,
  outboxId: { type: Schema.Types.ObjectId, default: null, index: true },
  acknowledgedAt: Date,
  response: { type: String, enum: ["seen", "safe", "needs-help"] },
}, baseOptions);

const organizationApplicationSchema = new Schema({
  applicantId: { type: Schema.Types.ObjectId, default: null, index: true },
  organizationName: { type: String, required: true },
  category: { type: String, required: true },
  contactName: { type: String, required: true },
  contactEmail: { type: String, required: true, lowercase: true },
  contactPhone: { type: String, required: true },
  address: { type: String, required: true },
  services: [{ type: String }],
  declaration: { type: Boolean, required: true },
  documentIds: [{ type: Schema.Types.ObjectId }],
  state: { type: String, enum: ["pending", "under-review", "changes-requested", "approved", "rejected", "suspended"], default: "pending", index: true },
  priority: { type: String, enum: ["low", "normal", "high"], default: "normal", index: true },
  assigneeId: { type: Schema.Types.ObjectId, default: null, index: true },
  reviewReason: String,
  decidedAt: Date,
  retentionClosedAt: Date,
  personalDataPurgedAt: Date,
  statusTokenHash: { type: String, select: false },
}, baseOptions);
organizationApplicationSchema.index({ state: 1, priority: 1, assigneeId: 1, createdAt: -1 });
organizationApplicationSchema.index({ state: 1, decidedAt: 1, updatedAt: 1 });
organizationApplicationSchema.index({ retentionClosedAt: 1 }, { sparse: true });

const organizationSchema = new Schema({
  applicationId: { type: Schema.Types.ObjectId, sparse: true, unique: true },
  name: { type: String, required: true },
  category: { type: String, required: true },
  address: { type: String },
  orgType: { type: String, enum: ["hospital", "ambulance", "police", "support-point", "other"], default: "other", index: true },
  geo: { type: { type: String, enum: ["Point"] }, coordinates: { type: [Number], default: undefined } },
  phone: { type: String, maxlength: 30 },
  services: [{ type: String, maxlength: 80 }],
  operatingHours: { type: String, maxlength: 200 },
  serviceRadiusKm: { type: Number, min: 0, max: 500 },
  availability: {
    state: { type: String, enum: ["available", "limited", "unavailable", "unknown"], default: "unknown" },
    note: { type: String, maxlength: 200 },
    updatedAt: Date,
  },
  capacity: { type: Schema.Types.Mixed, default: {} },
  status: { type: String, enum: ["pending", "verified", "suspended", "expired"], default: "pending", index: true },
  verifiedAt: Date,
}, baseOptions);
organizationSchema.index({ geo: "2dsphere" }, { sparse: true });

const directoryReportSchema = new Schema({
  // Either a HumanSafety-verified Organization (organizationId) or an external OpenStreetMap listing (externalId).
  organizationId: { type: Schema.Types.ObjectId, index: true },
  source: { type: String, enum: ["humansafety", "openstreetmap"], default: "humansafety", index: true },
  externalId: { type: String, maxlength: 40, index: true },
  externalName: { type: String, maxlength: 120 },
  externalCategory: { type: String, enum: ["hospital", "clinic", "police", "ambulance", "fire-station", "fuel"] },
  externalLocation: { lat: Number, lng: Number },
  reason: { type: String, enum: ["incorrect-contact", "incorrect-address", "closed-or-unavailable", "incorrect-services", "other"], required: true },
  description: { type: String, maxlength: 1500 },
  status: { type: String, enum: ["new", "reviewed", "dismissed"], default: "new", index: true },
  reviewNote: { type: String, maxlength: 500 },
  reviewedAt: Date,
  ipHash: { type: String, select: false },
}, baseOptions);
directoryReportSchema.index({ status: 1, createdAt: -1 });

const incidentSchema = new Schema({
  reporterId: { type: Schema.Types.ObjectId, default: null, index: true },
  category: { type: String, required: true },
  description: { type: String, required: true, maxlength: 10000 },
  status: { type: String, enum: ["submitted", "triage", "under-review", "more-information", "resolved", "dismissed", "appealed"], default: "submitted", index: true },
  priority: { type: String, enum: ["low", "normal", "high", "critical"], default: "normal" },
  assignedTo: { type: Schema.Types.ObjectId, default: null },
  resolutionReason: String,
  resolvedAt: Date,
  contentPurgedAt: Date,
  additionalInfo: [{ text: { type: String, maxlength: 5000 }, at: { type: Date, default: Date.now }, _id: false }],
  attachmentIds: [{ type: Schema.Types.ObjectId }],
}, baseOptions);
incidentSchema.index({ status: 1, resolvedAt: 1, updatedAt: 1 });

const contactSubmissionSchema = new Schema({
  name: { type: String, required: true, maxlength: 100 },
  emailOrPhone: { type: String, required: true, maxlength: 200 },
  subject: { type: String, required: true, maxlength: 150 },
  message: { type: String, required: true, maxlength: 5000 },
  consent: { type: Boolean, required: true },
  status: { type: String, enum: ["new", "reviewed", "closed"], default: "new" },
}, baseOptions);
contactSubmissionSchema.index({ createdAt: 1 });

const supportTicketSchema = new Schema({
  requesterId: { type: Schema.Types.ObjectId, default: null, index: true },
  category: { type: String, required: true },
  subject: { type: String, required: true },
  status: { type: String, enum: ["open", "assigned", "resolved", "closed"], default: "open", index: true },
  priority: { type: String, enum: ["low", "normal", "high"], default: "normal" },
  assigneeId: { type: Schema.Types.ObjectId, default: null },
  closedAt: Date,
  contentPurgeStartedAt: Date,
  contentPurgedAt: Date,
}, baseOptions);
supportTicketSchema.index({ status: 1, closedAt: 1, updatedAt: 1, contentPurgeStartedAt: 1 });

const trustedContactSchema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, required: true, index: true },
  contactUserId: { type: Schema.Types.ObjectId, default: null },
  externalPhoneHash: { type: String, select: false },
  externalPhoneEncrypted: { type: String, select: false },
  contactEmailHash: { type: String, select: false },
  contactEmailEncrypted: { type: String, select: false },
  emailConsent: { type: Boolean, default: false },
  emailVerifiedAt: { type: Date, default: null },
  emailInviteTokenHash: { type: String, default: null, select: false },
  emailInviteExpiresAt: { type: Date, default: null, select: false },
  name: { type: String, required: true },
  relationship: { type: String, default: "trusted-contact" },
  state: { type: String, enum: ["invited", "active", "declined", "blocked", "removed"], default: "invited" },
  consent: { type: Boolean, default: false },
  voiceConsent: { type: Boolean, default: false },
}, baseOptions);

const peerSupportProfileSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, unique: true, index: true },
  available: { type: Boolean, default: false, index: true },
  adultAttestedAt: { type: Date, default: null },
  topics: [{ type: String, enum: ["emotional-support", "safety-planning", "practical-guidance"] }],
  matchPoint: {
    type: { type: String, enum: ["Point"] },
    coordinates: { type: [Number] },
  },
  availableUntil: { type: Date, default: null, index: { expireAfterSeconds: 0 } },
}, baseOptions);
peerSupportProfileSchema.index({ matchPoint: "2dsphere" });
peerSupportProfileSchema.index({ available: 1, availableUntil: 1, topics: 1 });

const peerSupportRequestSchema = new Schema({
  requesterId: { type: Schema.Types.ObjectId, required: true, index: true },
  supporterId: { type: Schema.Types.ObjectId, required: true, index: true },
  topic: { type: String, enum: ["emotional-support", "safety-planning", "practical-guidance"], required: true },
  status: { type: String, enum: ["pending", "accepted", "declined", "cancelled", "closed", "blocked", "expired"], default: "pending", index: true },
  requesterActive: { type: Boolean, default: false },
  supporterActive: { type: Boolean, default: false },
  acceptedAt: Date,
  respondedAt: Date,
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 60 * 60 * 24 * 90 } },
}, baseOptions);
// Explicit names: the field-level `index: true` above already owns the default name (requesterId_1), and a second index with that name fails to build, which silently dropped this uniqueness guarantee.
peerSupportRequestSchema.index({ requesterId: 1 }, { name: "requesterId_active_unique", unique: true, partialFilterExpression: { requesterActive: true } });
peerSupportRequestSchema.index({ supporterId: 1 }, { name: "supporterId_active_unique", unique: true, partialFilterExpression: { supporterActive: true } });

const peerSupportBlockSchema = new Schema({
  blockerId: { type: Schema.Types.ObjectId, required: true, index: true },
  blockedId: { type: Schema.Types.ObjectId, required: true, index: true },
}, baseOptions);
peerSupportBlockSchema.index({ blockerId: 1, blockedId: 1 }, { unique: true });

const peerSupportReportSchema = new Schema({
  reporterId: { type: Schema.Types.ObjectId, default: null, index: true },
  reportedId: { type: Schema.Types.ObjectId, default: null, index: true },
  requestId: { type: Schema.Types.ObjectId, default: null, index: true },
  category: { type: String, enum: ["harassment", "unsafe-advice", "underage", "spam", "other"], required: true },
  details: { type: String, maxlength: 1000 },
  status: { type: String, enum: ["new", "reviewing", "resolved", "dismissed"], default: "new", index: true },
  reviewedBy: { type: Schema.Types.ObjectId, default: null },
  resolutionReason: { type: String, maxlength: 500 },
  resolvedAt: Date,
}, baseOptions);
peerSupportReportSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 });

const locationShareSchema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, required: true, index: true },
  recipientIds: [{ type: Schema.Types.ObjectId }],
  purpose: { type: String, required: true },
  consentVersion: { type: String, required: true },
  precision: { type: String, enum: ["approximate", "precise"], default: "approximate" },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 60 * 60 * 24 * 90 } }, // retained 90 days after expiry for access audit
  state: { type: String, enum: ["active", "paused", "stopped", "expired"], default: "active" },
  revokedAt: Date,
}, baseOptions);

const checkInSchema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, required: true, index: true },
  familyId: { type: Schema.Types.ObjectId, default: null, index: true },
  familyRecipientIds: [{ type: Schema.Types.ObjectId }],
  title: { type: String, required: true },
  dueAt: { type: Date, required: true, index: true },
  graceMinutes: { type: Number, min: 0, max: 1440, default: 15 },
  state: { type: String, enum: ["scheduled", "reminded", "completed", "overdue", "snoozed", "cancelled"], default: "scheduled" },
  completedAt: Date,
  snoozeCount: { type: Number, default: 0, min: 0, max: 3 },
  reminderSentAt: Date,
  overdueAt: Date,
  contactsAlertedAt: Date,
  contactsAlertedCount: Number,
  resolution: { actorId: Schema.Types.ObjectId, reason: String, at: Date },
}, baseOptions);

const paymentOrderSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  planId: { type: Schema.Types.ObjectId, required: true, index: true },
  razorpayOrderId: { type: String, required: true, unique: true },
  amountPaise: { type: Number, required: true },
  currency: { type: String, default: "INR" },
  receipt: { type: String, required: true },
  status: { type: String, enum: ["created", "paid", "failed", "expired"], default: "created" },
}, baseOptions);

const paymentSchema = new Schema({
  orderId: { type: Schema.Types.ObjectId, required: true, index: true },
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  razorpayPaymentId: { type: String, required: true, unique: true },
  razorpaySignature: { type: String, select: false },
  amountPaise: { type: Number, required: true },
  currency: { type: String, default: "INR" },
  status: { type: String, enum: ["created", "authorized", "captured", "failed", "refunded"], default: "created" },
}, baseOptions);

const webhookSchema = new Schema({
  providerEventId: { type: String, required: true, unique: true },
  eventType: { type: String, required: true },
  signatureValid: { type: Boolean, required: true },
  processed: { type: Boolean, default: false },
  processingError: { type: String, select: false },
  payloadHash: { type: String, select: false },
}, baseOptions);

const notificationOutboxSchema = new Schema({
  idempotencyKey: { type: String, required: true, unique: true },
  channel: { type: String, enum: ["push", "sms", "email", "in-app", "voice"], required: true },
  recipientHash: { type: String, required: true, select: false },
  recipientEncrypted: { type: String, required: true, select: false },
  messageEncrypted: { type: String, required: true, select: false },
  templateKey: { type: String, required: true },
  state: { type: String, enum: ["queued", "sending", "sent", "provider-delivered", "failed", "cancelled"], default: "queued" },
  attempts: { type: Number, default: 0 },
  providerId: String,
  nextAttemptAt: Date,
}, baseOptions);
notificationOutboxSchema.index({ state: 1, createdAt: 1, updatedAt: 1 });

const locationPointSchema = new Schema({
  shareId: { type: Schema.Types.ObjectId, required: true, index: true },
  ownerId: { type: Schema.Types.ObjectId, required: true, index: true },
  lat: { type: Number, required: true, min: -90, max: 90 },
  lng: { type: Number, required: true, min: -180, max: 180 },
  accuracy: { type: Number, min: 0, max: 100000 },
  capturedAt: { type: Date, required: true },
}, baseOptions);
locationPointSchema.index({ shareId: 1, capturedAt: -1 });
locationPointSchema.index({ capturedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

const organizationRequestSchema = new Schema({
  requesterId: { type: Schema.Types.ObjectId, required: true, index: true },
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  dataScope: [{ type: String }],
  note: { type: String, maxlength: 2000 },
  state: { type: String, enum: ["submitted", "queued", "delivered", "acknowledged", "accepted", "declined", "in-progress", "completed", "cancelled", "expired", "delivery-failed"], default: "submitted", index: true },
  assignedTo: { type: Schema.Types.ObjectId, default: null },
  assignedMemberId: { type: Schema.Types.ObjectId, default: null, index: true },
  assignedAt: Date,
  outcome: { type: String, maxlength: 1000 },
  emergencyId: { type: Schema.Types.ObjectId, default: null },
  source: { type: String, enum: ["user", "sos-auto"], default: "user", index: true },
  locationSnapshot: { lat: Number, lng: Number, accuracy: Number, capturedAt: Date },
  closedAt: Date,
  idempotencyKey: { type: String, required: true },
}, baseOptions);
organizationRequestSchema.index({ organizationId: 1, state: 1, createdAt: -1 });
organizationRequestSchema.index({ requesterId: 1, organizationId: 1, idempotencyKey: 1 }, { unique: true });

const notificationTemplateSchema = new Schema({
  key: { type: String, required: true },
  channel: { type: String, enum: ["push", "sms", "email", "in-app"], required: true },
  locale: { type: String, default: "en-IN" },
  subject: { type: String, maxlength: 200 },
  body: { type: String, required: true, maxlength: 5000 },
  state: { type: String, enum: ["draft", "active", "retired"], default: "draft" },
  version: { type: Number, default: 1 },
}, baseOptions);
notificationTemplateSchema.index({ key: 1, channel: 1, locale: 1 }, { unique: true });

const notificationDeliverySchema = new Schema({
  outboxId: { type: Schema.Types.ObjectId, required: true, index: true },
  provider: { type: String, required: true },
  providerId: { type: String },
  state: { type: String, enum: ["queued", "sending", "sent", "provider-delivered", "bounced", "failed"], default: "queued" },
  attempts: { type: Number, default: 1 },
  errorCode: { type: String, select: false },
  lastAttemptAt: { type: Date, default: Date.now },
}, baseOptions);
notificationDeliverySchema.index({ providerId: 1 }, { sparse: true });

const aiConversationSchema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, required: true, index: true },
  title: { type: String, maxlength: 200 },
  state: { type: String, enum: ["active", "deleted"], default: "active" },
  provider: { type: String, default: "disabled" },
  retentionUntil: { type: Date, index: true },
}, baseOptions);

const aiMessageSchema = new Schema({
  conversationId: { type: Schema.Types.ObjectId, required: true, index: true },
  role: { type: String, enum: ["user", "assistant", "system"], required: true },
  redactedContent: { type: String, required: true, maxlength: 20000 },
  safetyCode: { type: String, default: "standard" },
  providerUsage: { type: Schema.Types.Mixed, default: {} },
}, baseOptions);

const subscriptionPlanSchema = new Schema({
  name: { type: String, required: true },
  amountPaise: { type: Number, required: true, min: 0 },
  currency: { type: String, default: "INR" },
  billingInterval: { type: String, enum: ["day", "week", "month", "year", "one-time", "pending"], default: "pending" },
  subscriptionCycles: { type: Number, min: 1, max: 120 },
  benefits: [{ type: String }],
  active: { type: Boolean, default: false },
  razorpayPlanId: { type: String, sparse: true, unique: true },
}, baseOptions);

const subscriptionSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  planId: { type: Schema.Types.ObjectId, required: true },
  razorpaySubscriptionId: { type: String, required: true, unique: true },
  status: { type: String, enum: ["created", "authenticated", "active", "pending", "halted", "cancelled", "completed", "expired"], default: "created" },
  currentPeriodStart: Date,
  currentPeriodEnd: Date,
  cancelledAt: Date,
}, baseOptions);

const refundSchema = new Schema({
  paymentId: { type: Schema.Types.ObjectId, required: true, index: true },
  razorpayRefundId: { type: String, sparse: true, unique: true },
  amountPaise: { type: Number, required: true },
  reason: { type: String, maxlength: 500 },
  state: { type: String, enum: ["requested", "pending", "processed", "failed", "rejected"], default: "requested" },
  actorId: { type: Schema.Types.ObjectId, default: null },
  reviewedBy: { type: Schema.Types.ObjectId, default: null },
  reviewedAt: Date,
  reviewNote: { type: String, maxlength: 500 },
}, baseOptions);
refundSchema.index({ paymentId: 1 }, { name: "paymentId_open_unique", unique: true, partialFilterExpression: { state: { $in: ["requested", "pending"] } } });

const jobRunSchema = new Schema({
  jobKey: { type: String, required: true, index: true },
  runKey: { type: String, required: true, unique: true },
  state: { type: String, enum: ["started", "succeeded", "failed"], default: "started" },
  attempts: { type: Number, default: 1 },
  resultSummary: { type: Schema.Types.Mixed, default: {} },
  startedAt: { type: Date, default: Date.now },
  completedAt: Date,
}, baseOptions);
jobRunSchema.index({ startedAt: -1, jobKey: 1 });


const supportMessageSchema = new Schema({
  ticketId: { type: Schema.Types.ObjectId, required: true, index: true },
  authorType: { type: String, enum: ["user", "staff"], required: true },
  authorId: { type: Schema.Types.ObjectId, required: true },
  visibility: { type: String, enum: ["public", "internal"], default: "public" },
  body: { type: String, required: true, maxlength: 5000 },
}, baseOptions);
supportMessageSchema.index({ ticketId: 1, createdAt: 1 });

const systemSettingSchema = new Schema({
  key: { type: String, required: true, unique: true },
  value: { type: Schema.Types.Mixed, required: true },
  version: { type: Number, default: 1 },
  history: [{ value: Schema.Types.Mixed, version: Number, changedBy: Schema.Types.ObjectId, reason: String, at: Date, _id: false }],
  updatedBy: { type: Schema.Types.ObjectId, default: null },
}, baseOptions);

const deviceSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  installationId: { type: String, required: true, minlength: 8, maxlength: 100 },
  platform: { type: String, enum: ["ios", "android", "web"], required: true },
  label: { type: String, maxlength: 80 },
  appVersion: { type: String, maxlength: 30 },
  osVersion: { type: String, maxlength: 30 },
  pushProvider: { type: String, enum: ["fcm", "apns", "none"], default: "none" },
  pushTokenEncrypted: { type: String, select: false },
  pushTokenHash: { type: String, select: false, index: { sparse: true } },
  pushTokenUpdatedAt: Date,
  lastSeenAt: { type: Date, default: Date.now },
  revokedAt: { type: Date, default: null },
}, baseOptions);
deviceSchema.index({ userId: 1, installationId: 1 }, { unique: true });

const protectionActivitySchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true },
  deviceId: { type: Schema.Types.ObjectId, required: true },
  mode: { type: String, enum: ["unknown", "stationary", "walking", "riding"], required: true },
  speedKmh: { type: Number, min: 0, max: 400, default: null },
  location: {
    lat: { type: Number, min: -90, max: 90 },
    lng: { type: Number, min: -180, max: 180 },
    accuracy: { type: Number, min: 0, max: 100000 },
    capturedAt: Date,
  },
  expiresAt: { type: Date, required: true },
}, baseOptions);
protectionActivitySchema.index({ userId: 1, deviceId: 1 }, { unique: true });
protectionActivitySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const refreshTokenSchema = new Schema({
  tokenHash: { type: String, required: true, unique: true, select: false },
  familyId: { type: String, required: true, index: true },
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  deviceId: { type: Schema.Types.ObjectId, required: true, index: true },
  sessionId: { type: Schema.Types.ObjectId, default: null },
  familyExpiresAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  usedAt: { type: Date, default: null },
  graceExpiresAt: Date,
  rotationResultEncrypted: { type: String, select: false },
  revokedAt: { type: Date, default: null },
}, baseOptions);

const consentRecordSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true },
  type: { type: String, enum: ["terms", "privacy-policy", "location-sharing", "family-location-sharing", "family-emergency-alerts", "emergency-contact-alerts", "voice-emergency-calls", "peer-support", "peer-support-location", "device-events", "medical-details-sharing", "ai-assistant", "auto-sos", "organization-auto-share"], required: true },
  version: { type: String, required: true, maxlength: 40 },
  granted: { type: Boolean, required: true },
  deviceId: { type: Schema.Types.ObjectId, default: null },
  ipHash: { type: String },
}, baseOptions);
consentRecordSchema.index({ userId: 1, type: 1, createdAt: -1 });

const privacyRequestSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  type: { type: String, enum: ["export", "deletion"], required: true },
  state: { type: String, enum: ["requested", "in-review", "ready", "completed", "rejected", "cancelled"], default: "requested", index: true },
  reason: { type: String, maxlength: 500 },
  reviewNote: { type: String, maxlength: 500 },
  reviewedBy: { type: Schema.Types.ObjectId, default: null },
  readyUntil: Date,
  completedAt: Date,
}, baseOptions);
privacyRequestSchema.index({ userId: 1, type: 1, state: 1 });

const inAppNotificationSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true },
  type: { type: String, required: true, maxlength: 60 },
  title: { type: String, required: true, maxlength: 120 },
  body: { type: String, required: true, maxlength: 500 },
  data: { type: Schema.Types.Mixed, default: {} },
  broadcastId: { type: Schema.Types.ObjectId, default: null },
  readAt: { type: Date, default: null },
  expiresAt: { type: Date, default: () => new Date(Date.now() + 90 * 86_400_000), index: { expireAfterSeconds: 0 } },
}, baseOptions);
inAppNotificationSchema.index({ userId: 1, createdAt: -1 });
inAppNotificationSchema.index({ userId: 1, readAt: 1 });
inAppNotificationSchema.index({ userId: 1, broadcastId: 1 }, { unique: true, partialFilterExpression: { broadcastId: { $type: "objectId" } } });

const staffInboxNotificationSchema = new Schema({
  staffId: { type: Schema.Types.ObjectId, required: true, index: true },
  broadcastId: { type: Schema.Types.ObjectId, required: true },
  title: { type: String, required: true, maxlength: 120 },
  body: { type: String, required: true, maxlength: 500 },
  readAt: { type: Date, default: null },
}, baseOptions);
staffInboxNotificationSchema.index({ staffId: 1, createdAt: -1 });
staffInboxNotificationSchema.index({ staffId: 1, readAt: 1 });
staffInboxNotificationSchema.index({ staffId: 1, broadcastId: 1 }, { unique: true });

const adminAnnouncementSchema = new Schema({
  audience: { type: String, enum: ["all-users", "organization-members", "staff"], required: true },
  title: { type: String, required: true, maxlength: 120 },
  body: { type: String, required: true, maxlength: 500 },
  recipientCount: { type: Number, min: 0, default: 0 },
  status: { type: String, enum: ["sending", "sent", "partial"], default: "sending" },
  createdBy: { type: Schema.Types.ObjectId, required: true },
  completedAt: Date,
}, baseOptions);
adminAnnouncementSchema.index({ createdAt: -1 });

const emergencyDetailSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, unique: true },
  payloadEncrypted: { type: String, required: true, select: false },
  shareWithOrganizations: { type: Boolean, default: false },
}, baseOptions);

const organizationMemberSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  role: { type: String, enum: ["admin", "operator"], default: "operator" },
  status: { type: String, enum: ["active", "suspended", "removed"], default: "active", index: true },
  availability: { type: String, enum: ["available", "busy", "offline"], default: "offline" },
  lastLocation: { lat: Number, lng: Number, accuracy: Number, capturedAt: Date },
  linkedBy: { type: Schema.Types.ObjectId, default: null },
}, baseOptions);
organizationMemberSchema.index({ organizationId: 1, userId: 1 }, { unique: true });

const caseUpdateSchema = new Schema({
  caseId: { type: Schema.Types.ObjectId, required: true },
  organizationId: { type: Schema.Types.ObjectId, required: true },
  actorType: { type: String, enum: ["member", "requester", "staff", "system"], required: true },
  actorId: { type: Schema.Types.ObjectId, default: null },
  kind: { type: String, enum: ["created", "status", "note", "eta"], required: true },
  fromState: String,
  toState: String,
  note: { type: String, maxlength: 1000 },
  etaMinutes: { type: Number, min: 0, max: 1440 },
  visibleToRequester: { type: Boolean, default: true },
}, baseOptions);
caseUpdateSchema.index({ caseId: 1, createdAt: 1 });

const deviceEventSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  deviceId: { type: Schema.Types.ObjectId, required: true },
  idempotencyKey: { type: String, required: true },
  type: { type: String, enum: ["crash-suspected", "fall-suspected", "sos-hardware-trigger"], required: true },
  occurredAt: { type: Date, required: true },
  confidence: { type: Number, min: 0, max: 1 },
  summary: { type: Schema.Types.Mixed, default: {} },
  locationSnapshot: { lat: Number, lng: Number, accuracy: Number, capturedAt: Date },
  state: { type: String, enum: ["received", "confirmed", "dismissed", "expired"], default: "received", index: true },
  autoConfirmAt: { type: Date, default: null },
  autoConfirmed: { type: Boolean, default: false },
  emergencyId: { type: Schema.Types.ObjectId, default: null },
  resolvedAt: Date,
}, baseOptions);
deviceEventSchema.index({ state: 1, autoConfirmAt: 1 }); // auto-confirm job
deviceEventSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true });
deviceEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });

const locationAccessLogSchema = new Schema({
  shareId: { type: Schema.Types.ObjectId, required: true },
  ownerId: { type: Schema.Types.ObjectId, required: true },
  readerId: { type: Schema.Types.ObjectId, required: true },
  readerKind: { type: String, enum: ["owner", "recipient", "staff"], required: true },
  at: { type: Date, default: Date.now, index: { expireAfterSeconds: 60 * 60 * 24 * 90 } },
}, { strict: true });
locationAccessLogSchema.index({ shareId: 1, at: -1 });

const jobLockSchema = new Schema({
  name: { type: String, required: true, unique: true },
  lockedUntil: { type: Date, default: null },
  lastStartedAt: Date,
  lastFinishedAt: Date,
  lastStatus: Number,
  lastError: String,
  runCount: { type: Number, default: 0 },
}, baseOptions);

const notificationPreferenceSchema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, required: true, unique: true, index: true },
  preferences: { type: Schema.Types.Mixed, default: {} },
}, baseOptions);

const attachmentSchema = new Schema({
  resourceType: { type: String, enum: ["incident", "organization-application"], required: true },
  resourceId: { type: Schema.Types.ObjectId, required: true, index: true },
  uploadedBy: { type: Schema.Types.ObjectId, default: null },
  pathname: { type: String, required: true, select: false },
  filename: { type: String, required: true, maxlength: 120 },
  contentType: { type: String, enum: ["application/pdf", "image/jpeg", "image/png", "image/webp"], required: true },
  size: { type: Number, required: true, min: 1, max: 4 * 1024 * 1024 },
  digest: { type: String, required: true, select: false },
  scanStatus: { type: String, enum: ["clean"], required: true },
}, baseOptions);
attachmentSchema.index({ resourceType: 1, resourceId: 1, createdAt: -1 });
attachmentSchema.index({ resourceType: 1, resourceId: 1, digest: 1 }, { unique: true });

// Query-driven indexes. Admin lists sort by createdAt desc with an _id tie-break; the jobs scan by state and time.
for (const schema of [emergencySchema, paymentSchema, refundSchema, subscriptionSchema, incidentSchema, supportTicketSchema, organizationRequestSchema, privacyRequestSchema, organizationMemberSchema, trustedContactSchema, locationShareSchema, staffSchema]) {
  schema.index({ createdAt: -1, _id: -1 });
}

const sosPreferenceSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, unique: true },
  voiceAlertsEnabled: { type: Boolean, default: false },
  sosCountdownSeconds: { type: Number, min: 3, max: 30, default: 15 },
  autoSosCountdownSeconds: { type: Number, min: 10, max: 60, default: 30 },
  shareLocationWithSos: { type: Boolean, default: true },
  hardwareTriggerEnabled: { type: Boolean, default: true },
  shakeSosEnabled: { type: Boolean, default: false },
  crashDetectionEnabled: { type: Boolean, default: false },
  fallDetectionEnabled: { type: Boolean, default: false },
  autoShareEnabled: { type: Boolean, default: false },
  autoShareRadiusKm: { type: Number, min: 1, max: 100, default: 25 },
  organizations: [{ _id: false, organizationId: { type: Schema.Types.ObjectId, required: true }, scopes: [{ type: String }], addedAt: { type: Date, default: Date.now } }],
  customMessage: { type: String, maxlength: 140 },
}, baseOptions);
notificationOutboxSchema.index({ state: 1, nextAttemptAt: 1 }); // outbox job: due items
checkInSchema.index({ state: 1, dueAt: 1 }); // scheduler: reminders and overdue
checkInSchema.index({ state: 1, overdueAt: 1 }); // scheduler: contact alerts
auditSchema.index({ resourceType: 1, resourceId: 1, createdAt: -1 }); // record history in the Admin Console
trustedContactSchema.index({ contactUserId: 1, state: 1 }); // incoming requests and alert fan-out
trustedContactSchema.index({ ownerId: 1, state: 1 });
trustedContactSchema.index({ ownerId: 1, contactEmailHash: 1 });
locationShareSchema.index({ recipientIds: 1 }); // recipient reads
paymentOrderSchema.index({ status: 1, createdAt: 1 }); // payment reconciliation
familyMemberSchema.index({ userId: 1, state: 1 });


export const User = mongoose.models.User ?? mongoose.model("User", userSchema);
export const StaffAccount = mongoose.models.StaffAccount ?? mongoose.model("StaffAccount", staffSchema);
export const Session = mongoose.models.Session ?? mongoose.model("Session", sessionSchema);
export const OtpChallenge = mongoose.models.OtpChallenge ?? mongoose.model("OtpChallenge", otpSchema);
export const AuditLog = mongoose.models.AuditLog ?? mongoose.model("AuditLog", auditSchema);
export const Family = mongoose.models.Family ?? mongoose.model("Family", familySchema);
export const FamilyMember = mongoose.models.FamilyMember ?? mongoose.model("FamilyMember", familyMemberSchema);
export const FamilyLocationShare = mongoose.models.FamilyLocationShare ?? mongoose.model("FamilyLocationShare", familyLocationShareSchema);
export const FamilyLocationAccessLog = mongoose.models.FamilyLocationAccessLog ?? mongoose.model("FamilyLocationAccessLog", familyLocationAccessLogSchema);
export const FamilySafePlace = mongoose.models.FamilySafePlace ?? mongoose.model("FamilySafePlace", familySafePlaceSchema);
export const FamilySafePlaceAccessLog = mongoose.models.FamilySafePlaceAccessLog ?? mongoose.model("FamilySafePlaceAccessLog", familySafePlaceAccessLogSchema);
export const FamilyJourney = mongoose.models.FamilyJourney ?? mongoose.model("FamilyJourney", familyJourneySchema);
export const FamilyJourneyAccessLog = mongoose.models.FamilyJourneyAccessLog ?? mongoose.model("FamilyJourneyAccessLog", familyJourneyAccessLogSchema);
export const Emergency = mongoose.models.Emergency ?? mongoose.model("Emergency", emergencySchema);
export const EmergencyRecipient = mongoose.models.EmergencyRecipient ?? mongoose.model("EmergencyRecipient", emergencyRecipientSchema);
export const OrganizationApplication = mongoose.models.OrganizationApplication ?? mongoose.model("OrganizationApplication", organizationApplicationSchema);
export const Organization = mongoose.models.Organization ?? mongoose.model("Organization", organizationSchema);
export const DirectoryReport = mongoose.models.DirectoryReport ?? mongoose.model("DirectoryReport", directoryReportSchema);
export const Incident = mongoose.models.Incident ?? mongoose.model("Incident", incidentSchema);
export const ContactSubmission = mongoose.models.ContactSubmission ?? mongoose.model("ContactSubmission", contactSubmissionSchema);
export const SupportTicket = mongoose.models.SupportTicket ?? mongoose.model("SupportTicket", supportTicketSchema);
export const TrustedContact = mongoose.models.TrustedContact ?? mongoose.model("TrustedContact", trustedContactSchema);
export const PeerSupportProfile = mongoose.models.PeerSupportProfile ?? mongoose.model("PeerSupportProfile", peerSupportProfileSchema);
export const PeerSupportRequest = mongoose.models.PeerSupportRequest ?? mongoose.model("PeerSupportRequest", peerSupportRequestSchema);
export const PeerSupportBlock = mongoose.models.PeerSupportBlock ?? mongoose.model("PeerSupportBlock", peerSupportBlockSchema);
export const PeerSupportReport = mongoose.models.PeerSupportReport ?? mongoose.model("PeerSupportReport", peerSupportReportSchema);
export const LocationShare = mongoose.models.LocationShare ?? mongoose.model("LocationShare", locationShareSchema);
export const CheckIn = mongoose.models.CheckIn ?? mongoose.model("CheckIn", checkInSchema);
export const PaymentOrder = mongoose.models.PaymentOrder ?? mongoose.model("PaymentOrder", paymentOrderSchema);
export const Payment = mongoose.models.Payment ?? mongoose.model("Payment", paymentSchema);
export const PaymentWebhookEvent = mongoose.models.PaymentWebhookEvent ?? mongoose.model("PaymentWebhookEvent", webhookSchema);
export const NotificationOutbox = mongoose.models.NotificationOutbox ?? mongoose.model("NotificationOutbox", notificationOutboxSchema);
export const LocationPoint = mongoose.models.LocationPoint ?? mongoose.model("LocationPoint", locationPointSchema);
export const OrganizationRequest = mongoose.models.OrganizationRequest ?? mongoose.model("OrganizationRequest", organizationRequestSchema);
export const NotificationTemplate = mongoose.models.NotificationTemplate ?? mongoose.model("NotificationTemplate", notificationTemplateSchema);
export const NotificationDelivery = mongoose.models.NotificationDelivery ?? mongoose.model("NotificationDelivery", notificationDeliverySchema);
export const AiConversation = mongoose.models.AiConversation ?? mongoose.model("AiConversation", aiConversationSchema);
export const AiMessage = mongoose.models.AiMessage ?? mongoose.model("AiMessage", aiMessageSchema);
export const SubscriptionPlan = mongoose.models.SubscriptionPlan ?? mongoose.model("SubscriptionPlan", subscriptionPlanSchema);
export const Subscription = mongoose.models.Subscription ?? mongoose.model("Subscription", subscriptionSchema);
export const Refund = mongoose.models.Refund ?? mongoose.model("Refund", refundSchema);
export const JobRun = mongoose.models.JobRun ?? mongoose.model("JobRun", jobRunSchema);
export const NotificationPreference = mongoose.models.NotificationPreference ?? mongoose.model("NotificationPreference", notificationPreferenceSchema);
export const StaffInboxNotification = mongoose.models.StaffInboxNotification ?? mongoose.model("StaffInboxNotification", staffInboxNotificationSchema);
export const AdminAnnouncement = mongoose.models.AdminAnnouncement ?? mongoose.model("AdminAnnouncement", adminAnnouncementSchema);

export const AdminPasswordResetToken = mongoose.models.AdminPasswordResetToken ?? mongoose.model("AdminPasswordResetToken", adminPasswordResetSchema);

export const FamilyInvitation = mongoose.models.FamilyInvitation ?? mongoose.model("FamilyInvitation", familyInvitationSchema);
export const FamilyInviteLink = mongoose.models.FamilyInviteLink ?? mongoose.model("FamilyInviteLink", familyInviteLinkSchema);
export const SupportMessage = mongoose.models.SupportMessage ?? mongoose.model("SupportMessage", supportMessageSchema);
export const SystemSetting = mongoose.models.SystemSetting ?? mongoose.model("SystemSetting", systemSettingSchema);
export const Device = mongoose.models.Device ?? mongoose.model("Device", deviceSchema);
export const ProtectionActivity = mongoose.models.ProtectionActivity ?? mongoose.model("ProtectionActivity", protectionActivitySchema);
export const RefreshToken = mongoose.models.RefreshToken ?? mongoose.model("RefreshToken", refreshTokenSchema);
export const ConsentRecord = mongoose.models.ConsentRecord ?? mongoose.model("ConsentRecord", consentRecordSchema);
export const PrivacyRequest = mongoose.models.PrivacyRequest ?? mongoose.model("PrivacyRequest", privacyRequestSchema);
export const InAppNotification = mongoose.models.InAppNotification ?? mongoose.model("InAppNotification", inAppNotificationSchema);
export const EmergencyDetail = mongoose.models.EmergencyDetail ?? mongoose.model("EmergencyDetail", emergencyDetailSchema);
export const OrganizationMember = mongoose.models.OrganizationMember ?? mongoose.model("OrganizationMember", organizationMemberSchema);
export const CaseUpdate = mongoose.models.CaseUpdate ?? mongoose.model("CaseUpdate", caseUpdateSchema);
export const DeviceEvent = mongoose.models.DeviceEvent ?? mongoose.model("DeviceEvent", deviceEventSchema);
export const LocationAccessLog = mongoose.models.LocationAccessLog ?? mongoose.model("LocationAccessLog", locationAccessLogSchema);
/** Fixed-window counters for the MongoDB rate-limit fallback (used when Upstash Redis is not configured). Expired by a TTL index. */
const rateLimitBucketSchema = new Schema({
  _id: { type: String },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
}, { versionKey: false, strict: true });
rateLimitBucketSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const RateLimitBucket = mongoose.models.RateLimitBucket ?? mongoose.model("RateLimitBucket", rateLimitBucketSchema);
export const JobLock = mongoose.models.JobLock ?? mongoose.model("JobLock", jobLockSchema);
export const SosPreference = mongoose.models.SosPreference ?? mongoose.model("SosPreference", sosPreferenceSchema);
export const Attachment = mongoose.models.Attachment ?? mongoose.model("Attachment", attachmentSchema);
