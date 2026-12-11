/** Response/request shapes read from the backend route handlers. Dates are ISO-8601 UTC strings. */
export interface Paged<T> { items: T[]; nextCursor: string | null }
export interface Items<T> { items: T[] }

// ---- Auth
export interface AuthUser { id: string; displayName: string; phone: string }
export interface LoginResult { user: AuthUser; deviceId: string; accessToken: string; tokenType: "Bearer"; expiresInSeconds: number; refreshToken: string; refreshExpiresInSeconds: number }
export interface DeviceInput { installationId: string; platform: "ios" | "android"; label?: string; appVersion?: string; osVersion?: string }
export interface SessionInfo { id: string; displayName: string; phone: string; deviceId: string | null }
export interface OtpRequested { expiresInSeconds: number; delivery: string }
export interface OtpVerified { proofExpiresInSeconds: number; proof: string }
export type OrgType = "hospital" | "ambulance" | "police" | "support-point" | "other";
export type OrgRole = "admin" | "operator";
export type MemberAvailability = "available" | "busy" | "offline";
export interface Membership { organizationId: string; name: string; orgType: OrgType; role: OrgRole; verified: boolean; availability: MemberAvailability }

export interface Profile { id: string; displayName: string; phone: string; email: string | null; emailVerified: boolean; vipActive: boolean; createdAt: string | null; avatarUrl: string | null }
export type OrganizationApplicationState = "pending" | "under-review" | "changes-requested" | "approved" | "rejected" | "suspended";
export interface OrganizationApplicationDto { id: string; organizationName: string; category: string; contactName: string; contactEmail: string; contactPhone: string; address: string; services: string[]; state: OrganizationApplicationState; reviewReason: string | null; createdAt: string; updatedAt: string; organizationId: string | null; organizationLinked: boolean }
export interface OrganizationApplications { items: OrganizationApplicationDto[]; activeCount: number }
export interface DeviceDto { id: string; platform: string; label: string | null; appVersion: string | null; osVersion: string | null; pushRegistered: boolean; pushProvider: string; lastSeenAt: string | null; createdAt: string | null; current: boolean }

// ---- Emergencies
export type EmergencyCategory = "medical" | "accident" | "personal-safety" | "family" | "vehicle" | "unsafe" | "other";
export type EmergencyState = "created" | "active" | "cancelled" | "closed";
export type RecipientState = "queued" | "sending" | "sent" | "provider-delivered" | "acknowledged" | "failed" | "cancelled" | "expired";
export interface TestModeReport { test: true; realAlertSent: false; notificationsSent: 0; steps: { key: string; label: string; ok: boolean; detail: string }[]; summary: string; notice: string }
export interface FamilyInviteLinkCreated { id: string; code: string; url: string; qrSvg: string; expiresAt: string; singleUse: true; grantsLocationAccess: false }
export interface FamilyJoinResult { familyId: string; familyName: string; joined: true; role: "member"; locationSharing: "off" }
export type PlaceCategory = "hospital" | "clinic" | "police" | "ambulance" | "fire-station" | "fuel";
/** External OpenStreetMap listing. Never HumanSafety-verified. */
export interface OsmPlace { id: string; source: "openstreetmap"; verified: false; category: PlaceCategory; categoryLabel: string; name: string; phone: string | null; address: string | null; openingHours: string | null; location: { lat: number; lng: number }; distanceKm: number; osmUrl: string; directionsUrl: string }
export interface NearbyPlacesResult { items: OsmPlace[]; dataStatus: "fresh" | "cached" | "stale"; fetchedAt: string; truncated: boolean; source: string; attribution: string; verified: false; disclaimer: string }
export interface GeocodeResult { items: { name: string; lat: number; lng: number; type: string | null }[]; attribution: string }
export type PlaceReportReason = "incorrect-contact" | "incorrect-address" | "closed-or-unavailable" | "other";
export interface Coordinates { lat: number; lng: number; accuracy?: number; capturedAt?: string }
export interface EmergencyInput { category: EmergencyCategory; note?: string; locationSnapshot?: Coordinates; triggerSource?: "manual" | "hardware" }
export type OrgScope = "identity" | "contact" | "location" | "medical-details";
export interface OrgDispatchInfo { requested: number; organizations: { id: string; name: string; orgType: OrgType; distanceKm: number }[]; skipped?: "auto-share-off" | "consent-missing" | "no-location" | "none-allowed" | "none-in-range" }
export interface EmergencyCreated { id: string; state: EmergencyState; recipientCount: number; emailQueued?: number; deliveryStatus: string; voiceCallStatus?: "off" | "provider-unavailable" | "queued" | "no-eligible-contacts"; repeated?: boolean; organizations?: OrgDispatchInfo }
export interface EmergencyListItem { id: string; category: EmergencyCategory; state: EmergencyState; escalationLevel: number; createdAt: string; reason: string | null }
export interface EmergencyDetail { id: string; category: EmergencyCategory; state: EmergencyState; note: string | null; escalationLevel: number; createdAt: string; reason: string | null; triggerSource?: string; organizations?: { requestId: string; organizationId: string; name: string | null; orgType: OrgType | null; state: string; automatic: boolean }[]; recipients: { id: string; type: "user" | "external"; channel: string; state: RecipientState; acknowledgedAt: string | null }[]; notice: string }
export interface EmergencyRecipientDto { id: string; channel: string; state: RecipientState; response: "seen" | "safe" | "needs-help" | null; acknowledgedAt: string | null }

// ---- Family
export type FamilyRole = "owner" | "admin" | "member";
export interface FamilySummary { id: string; name: string; status: string; myRole: FamilyRole }
export interface FamilyDetail { id: string; name: string; myRole: FamilyRole; isOwner: boolean }
export interface FamilyMemberDto { id: string; userId: string; displayName: string; role: FamilyRole; joinedAt: string; isMe: boolean; familyAlertPreferences: { sos: boolean; checkIns: boolean } }
export interface FamilyAlertPreferences { sos: boolean; checkIns: boolean }
export interface FamilySafePlaceDto { id: string; ownerId: string; ownerName: string; name: string; category: "home" | "work" | "school" | "other"; precision: SharePrecision; lat: number; lng: number; radiusMeters: number; updatedAt: string }
export interface FamilyJourneyDto { id: string; ownerId: string; ownerName: string; isOwner: boolean; destination: string; etaAt: string; precision: SharePrecision; state: "active" | "completed" | "cancelled" | "expired"; latest: { lat: number; lng: number; accuracy: number | null; capturedAt: string } | null; stale: boolean; expiresAt: string; createdAt: string }
export interface FamilyInvitationDto { id: string; role: "admin" | "member"; state: "pending" | "accepted" | "declined" | "revoked" | "expired"; expiresAt: string }
export interface IncomingFamilyInvitation { id: string; familyId: string; familyName: string; role: "admin" | "member"; expiresAt: string; createdAt: string }
export interface FamilyLocationShareDto { id: string; recipientCount: number; precision: SharePrecision; state: ShareState; expiresAt: string; createdAt: string }
export interface FamilyLocationItem { id: string; ownerName: string; precision: SharePrecision; latest: { lat: number; lng: number; accuracy: number | null; capturedAt: string } | null; stale: boolean; expiresAt: string }

// ---- Trusted contacts
export type ContactState = "invited" | "active" | "declined" | "blocked" | "removed";
/** `contactUserId` is NOT returned by the backend today (gap G-01); it is typed optional so the UI can use it once exposed. */
export interface TrustedContactDto { id: string; name: string; relationship: string; state: ContactState; consent: boolean; voiceConsent: boolean; registeredUser: boolean; contactUserId?: string | null; email: string | null; emailConsent: boolean; emailVerified: boolean }
export interface IncomingContact { id: string; ownerName: string; relationship: string; state: ContactState; voiceConsent: boolean; createdAt: string }
export interface ContactCreated { id: string; name: string; state: "invited"; registeredUser: boolean; requiresAcceptance: true; delivery: string; emailDelivery: "not-provided" | "queued" }

// ---- Location
export type SharePrecision = "approximate" | "precise";
export type ShareState = "active" | "paused" | "stopped" | "expired";
export interface LocationShareDto { id: string; purpose: string; precision: SharePrecision; state: ShareState; recipientCount: number; expiresAt: string | null; createdAt: string | null }
export interface ShareLatest { state: ShareState; expiresAt: string; precision?: SharePrecision; latest: { lat: number; lng: number; accuracy: number | null; capturedAt: string } | null }
export interface AccessLogEntry { reader: string; kind: string; at: string }

// ---- Check-ins
export type CheckInState = "scheduled" | "reminded" | "completed" | "overdue" | "snoozed" | "cancelled";
export interface CheckInDto { id: string; title: string; state: CheckInState; dueAt: string | null; graceMinutes: number; completedAt: string | null; familyRecipientCount: number }

// ---- Organizations (user side)
export interface OrgPublic { id: string; name: string; orgType: OrgType; category: string; address: string | null; phone: string | null; services: string[]; operatingHours: string | null; availability: { state: "available" | "limited" | "unavailable" | "unknown"; note: string | null; updatedAt: string | null }; distanceKm?: number; disclaimer: string }
export interface NearbyResult { items: OrgPublic[]; disclaimer: string }
export type DataScope = "identity" | "contact" | "location" | "medical-details";
export type RequestState = "submitted" | "queued" | "delivered" | "acknowledged" | "accepted" | "declined" | "in-progress" | "completed" | "cancelled" | "expired" | "delivery-failed";
export interface OrgRequestListItem { id: string; organizationId: string; organizationName: string | null; state: RequestState; dataScope: DataScope[]; createdAt: string | null; closedAt: string | null }
export interface OrgRequestInput { organizationId: string; dataScope: DataScope[]; note?: string; emergencyId?: string; location?: Coordinates }
export interface OrgRequestDetail { id: string; state: RequestState; dataScope: DataScope[]; note: string | null; createdAt: string; organization: { id: string; name: string; orgType: OrgType; phone: string | null } | null; updates: { id: string; kind: "created" | "status" | "note" | "eta"; toState: RequestState | null; note: string | null; etaMinutes: number | null; at: string }[]; tracking: { lat: number; lng: number; capturedAt: string; etaMinutes: number | null } | null; canCancel: boolean; disclaimer: string }

// ---- Incidents, support, AI
export type IncidentStatus = "submitted" | "triage" | "under-review" | "more-information" | "resolved" | "dismissed" | "appealed";
export interface IncidentListItem { id: string; category: string; status: IncidentStatus; createdAt: string | null }
export interface IncidentDetail { id: string; category: string; description: string; status: IncidentStatus; createdAt: string; needsInformation: boolean; outcome: string | null; additionalInformation: { text: string; at: string }[] }
export interface AttachmentResult { id: string; filename: string; contentType: string; size: number; scanStatus: string }
export interface TicketListItem { id: string; category: string; subject: string; status: string; createdAt: string | null }
export interface TicketDetail { id: string; category: string; subject: string; status: string; createdAt: string; messages: { id: string; from: "you" | "support"; body: string; at: string }[] }
export interface AiStatus { available: boolean; limits: Record<string, unknown> }
export interface AiConversationItem { id: string; title: string | null; state: string; createdAt: string | null }
export interface AiConversationDetail { id: string; title: string | null; messages: { id: string; role: "system" | "user" | "assistant"; content: string; safetyCode: string }[] }
export interface AiReply { reply: string; safetyNotice: string }

// ---- Notifications, privacy, billing
export interface NotificationDto { id: string; type: string; title: string; body: string; data: Record<string, string>; read: boolean; readAt: string | null; createdAt: string | null }
export type NotificationPreferences = Record<string, { enabled: boolean; channels: ("push" | "sms" | "email" | "in-app")[] }>;
export type ConsentType = "terms" | "privacy-policy" | "location-sharing" | "family-location-sharing" | "family-emergency-alerts" | "emergency-contact-alerts" | "device-events" | "medical-details-sharing" | "ai-assistant" | "auto-sos" | "organization-auto-share" | "voice-emergency-calls" | "peer-support" | "peer-support-location";
export interface ConsentState { types: ConsentType[]; current: Partial<Record<ConsentType, { granted: boolean; version: string; at: string }>>; history: { id: string; type: ConsentType; version: string; granted: boolean; at: string }[] }
export interface PrivacyRequestDto { id: string; type: "export" | "deletion"; state: string; reviewNote: string | null; readyUntil: string | null; completedAt: string | null; createdAt: string | null }
export interface EmergencyDetails { bloodGroup: string; allergies: string[]; conditions: string[]; medications: string[]; notes?: string; shareWithOrganizations: boolean }
export interface PlanDto { id: string; name: string; amountPaise: number; currency: string; billingInterval: string; benefits: string[]; available: boolean }
export interface PlansResult { items: PlanDto[]; vipPricingConfigured: boolean }
export interface SubscriptionDto { id: string; status: string; currentPeriodStart: string | null; currentPeriodEnd: string | null }
export interface DeviceEventDto { id: string; type: "crash-suspected" | "fall-suspected" | "sos-hardware-trigger"; state: "received" | "confirmed" | "dismissed" | "expired"; occurredAt: string | null; emergencyId: string | null; createdAt: string | null }

// ---- Peer support
export type PeerSupportTopic = "emotional-support" | "safety-planning" | "practical-guidance";
export type PeerSupportReportCategory = "harassment" | "unsafe-advice" | "underage" | "spam" | "other";
export type PeerSupportRequestStatus = "pending" | "accepted" | "declined" | "cancelled" | "closed" | "blocked" | "expired";
export interface PeerSupportAvailability {
  available: boolean;
  adultAttested: boolean;
  topics: PeerSupportTopic[];
  availableUntil: string | null;
  consents: { peerSupport: boolean; approximateLocation: boolean };
  notice: string;
}
export interface PeerSupportMatch {
  supporterId: string;
  firstName: string;
  topics: PeerSupportTopic[];
  distance: "under-5-km" | "5-to-15-km" | "15-to-30-km" | "30-km-or-more";
}
export interface PeerSupportRequestDto {
  id: string;
  direction: "incoming" | "outgoing";
  peerId: string;
  peerName: string;
  peerPhone: string | null;
  topic: PeerSupportTopic;
  status: PeerSupportRequestStatus;
  createdAt: string;
  expiresAt: string;
}
export interface PeerSupportBlockDto { userId: string; name: string; createdAt: string }

// ---- Organization staff workspace
export interface OrgProfile extends OrgPublic { capacity: Partial<Record<"beds" | "icuBeds" | "emergencyBays" | "ambulancesAvailable" | "officersOnDuty", number>>; serviceRadiusKm: number | null; hasLocation: boolean; myRole: OrgRole }
export interface OrgProfilePatch { phone?: string; services?: string[]; operatingHours?: string; serviceRadiusKm?: number; location?: { lat: number; lng: number } }
export interface AvailabilityInput { state: "available" | "limited" | "unavailable"; note?: string; capacity?: Partial<Record<"beds" | "icuBeds" | "emergencyBays" | "ambulancesAvailable" | "officersOnDuty", number>> }
export interface OrgMemberDto { id: string; name: string; role: OrgRole; status: "invited" | "active" | "suspended" | "removed"; availability: MemberAvailability; lastLocationAt: string | null }
export interface CaseListItem { id: string; state: RequestState; createdAt: string | null; assigned: boolean; assignedToMe: boolean; wantsLocation: boolean; notePreview: string | null }
export interface CaseAction { key: "acknowledge" | "accept" | "decline" | "start" | "complete" | "release"; label: string; reason: "required" | "optional" | "none" }
export interface CaseDetail {
  id: string; state: RequestState; createdAt: string; note: string | null; dataScope: DataScope[];
  requester: { name: string | null; phone: string | null };
  location: { lat: number; lng: number; accuracy?: number | null; capturedAt?: string | null; precision: "exact" | "approximate" } | null;
  medical: unknown; assignedTo: string | null; assignedToMe: boolean; availableActions: CaseAction[];
  updates: { id: string; kind: "created" | "status" | "note" | "eta"; actorType: string; fromState: RequestState | null; toState: RequestState | null; note: string | null; etaMinutes: number | null; visibleToRequester: boolean; at: string }[];
  disclaimer: string;
}
export type CaseUpdateInput = { kind: "note"; note: string; visibleToRequester: boolean } | { kind: "eta"; etaMinutes: number; note?: string };

// ---- Safety: SOS settings, incoming alerts, entitlements, automatic alerts
export interface Entitlements { tier: "free" | "vip"; maxTrustedContacts: number; maxActiveLocationShares: number; maxLocationShareHours: number; maxOwnedFamilies: number; maxFamilyPendingInvitations: number; aiMessagesPerDay: number; maxAutoShareOrganizations: number; maxOrganizationsPerSos: number; dataExportsPerDay: number; customSosMessage: boolean; prioritySupport: boolean }
export interface EntitlementsResult { current: Entitlements; free: Entitlements; vip: Entitlements; alwaysFree: string[] }
export interface SosPreferences {
  sosCountdownSeconds: number; autoSosCountdownSeconds: number; shareLocationWithSos: boolean; hardwareTriggerEnabled: boolean; shakeSosEnabled: boolean;
  crashDetectionEnabled: boolean; fallDetectionEnabled: boolean; autoShareEnabled: boolean; autoShareRadiusKm: number; voiceAlertsEnabled: boolean; voiceCallsConfigured: boolean; customMessage: string | null;
  organizations: { organizationId: string; scopes: OrgScope[]; name: string | null; orgType: OrgType | null; stillVerified: boolean }[];
  consents: { autoSos: boolean; organizationAutoShare: boolean; deviceEvents: boolean; locationSharing: boolean; voiceEmergencyCalls: boolean };
  entitlements: Entitlements; notice: string;
}
export type SosPreferencesInput = Partial<Omit<SosPreferences, "organizations" | "consents" | "entitlements" | "notice" | "voiceCallsConfigured">> & { organizations?: { organizationId: string; scopes: OrgScope[] }[] };
export interface IncomingAlertItem { emergencyId: string; recipientId: string; ownerName: string; category: EmergencyCategory; triggerSource: string; state: EmergencyState; createdAt: string; hasLocation: boolean; myResponse: "seen" | "safe" | "needs-help" | null; acknowledgedAt: string | null }
export interface IncomingAlertDetail { emergencyId: string; recipientId: string; ownerName: string; ownerPhone: string | null; category: EmergencyCategory; triggerSource: string; note: string | null; state: EmergencyState; createdAt: string; location: { lat: number; lng: number; accuracy: number | null; capturedAt: string | null } | null; myResponse: "seen" | "safe" | "needs-help" | null; notice: string }
export interface IncomingShareItem { id: string; ownerName: string; purpose: string; precision: "approximate" | "precise"; state: string; expiresAt: string; createdAt: string }
export type DeviceEventKind = "crash-suspected" | "fall-suspected" | "sos-hardware-trigger";
export interface DeviceEventInput { type: DeviceEventKind; occurredAt: string; confidence?: number; summary?: { peakG?: number; speedKmh?: number; durationMs?: number; impactCount?: number }; locationSnapshot?: Coordinates; confirmationRequired?: boolean; autoConfirmAfterSeconds?: number }
export interface DeviceEventCreated { id: string; state: string; action: "ask-user-to-confirm" | "emergency-created"; autoConfirmAt?: string | null; emergency?: EmergencyCreated; repeated?: boolean }
export type ProtectionMode = "unknown" | "stationary" | "walking" | "riding";
export interface ProtectionActivityInput { mode: ProtectionMode; speedKmh: number | null; location: Coordinates }
export interface SubscriptionCheckout { keyId: string; checkoutUrl: string | null; subscriptionId: string; internalSubscriptionId: string }
