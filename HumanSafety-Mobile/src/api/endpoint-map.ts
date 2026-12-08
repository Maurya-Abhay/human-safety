/**
 * The complete list of backend endpoints this app calls. Every entry was read from the backend route handler (not
 * only API.md). All network calls go through these entries, so a test can prove that nothing outside this list
 * (admin, cron, webhook, public-site) is ever requested.
 */
export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type Workspace = "shared" | "user" | "organization";
export type AuthKind = "public" | "user" | "org-member" | "org-admin";

export interface Endpoint {
  readonly method: Method;
  /** Path relative to /api/v1 with {placeholders}. */
  readonly path: string;
  readonly workspace: Workspace;
  readonly auth: AuthKind;
  /** Screen(s) or action(s) that call it. */
  readonly used: string;
}

const e = (method: Method, path: string, workspace: Workspace, auth: AuthKind, used: string): Endpoint => ({ method, path, workspace, auth, used });

export const EP = {
  // ---- Shared auth & session
  login: e("POST", "/auth/login", "shared", "public", "(auth)/user-login, organization-login"),
  register: e("POST", "/auth/register", "shared", "public", "(auth)/set-password"),
  otpRequest: e("POST", "/auth/otp/request", "shared", "public", "(auth)/user-register, verify-otp (resend)"),
  otpVerify: e("POST", "/auth/otp/verify", "shared", "public", "(auth)/verify-otp"),
  passwordForgot: e("POST", "/auth/password/forgot", "shared", "public", "(auth)/forgot-password"),
  passwordReset: e("POST", "/auth/password/reset", "shared", "public", "(auth)/reset-password"),
  tokenRefresh: e("POST", "/auth/token/refresh", "shared", "public", "api client (automatic)"),
  sessionGet: e("GET", "/auth/session", "shared", "user", "session restore"),
  sessionLogout: e("POST", "/auth/session", "shared", "user", "logout"),
  logoutAll: e("POST", "/auth/logout-all", "shared", "user", "settings/devices"),
  devicesList: e("GET", "/devices", "shared", "user", "settings/devices"),
  deviceRevoke: e("DELETE", "/devices/{deviceId}", "shared", "user", "settings/devices"),
  deviceUpdate: e("PATCH", "/devices/{deviceId}", "shared", "user", "app start (version sync)"),
  pushTokenSet: e("PUT", "/devices/{deviceId}/push-token", "shared", "user", "notifications registration"),
  pushTokenDelete: e("DELETE", "/devices/{deviceId}/push-token", "shared", "user", "notification preferences"),
  notificationsList: e("GET", "/notifications", "shared", "user", "notifications inbox"),
  notificationDelete: e("DELETE", "/notifications/{notificationId}", "shared", "user", "notification detail"),
  notificationsRead: e("POST", "/notifications/read", "shared", "user", "notifications inbox/detail"),
  notificationsUnread: e("GET", "/notifications/unread-count", "shared", "user", "tab badges"),
  notifPrefsGet: e("GET", "/notification-preferences", "shared", "user", "settings/notifications"),
  notifPrefsSet: e("PUT", "/notification-preferences", "shared", "user", "settings/notifications"),
  profileGet: e("GET", "/profile", "shared", "user", "profile, home"),
  profileUpdate: e("PATCH", "/profile", "shared", "user", "settings/edit-profile"),
  profileAvatarGet: e("GET", "/profile/avatar", "shared", "user", "profile photo"),
  profileAvatarUpload: e("POST", "/profile/avatar", "shared", "user", "settings/edit-profile"),
  orgApplicationsList: e("GET", "/org/applications", "shared", "user", "(user)/organization-applications"),
  orgApplicationCreate: e("POST", "/org/applications", "shared", "user", "(user)/organization-applications"),
  orgApplicationLink: e("POST", "/org/applications/{applicationId}/link", "shared", "user", "(user)/organization-applications"),
  emailRequest: e("POST", "/profile/email/request-verification", "shared", "user", "settings/edit-profile"),
  emailVerify: e("POST", "/profile/email/verify", "shared", "user", "settings/edit-profile"),
  consentsGet: e("GET", "/privacy/consents", "shared", "user", "settings/privacy, consent gates"),
  consentRecord: e("POST", "/privacy/consents", "shared", "user", "settings/privacy, consent gates"),
  supportList: e("GET", "/support/tickets", "shared", "user", "support/index"),
  supportCreate: e("POST", "/support/tickets", "shared", "user", "support/new"),
  supportGet: e("GET", "/support/tickets/{ticketId}", "shared", "user", "support/[id]"),
  supportReply: e("POST", "/support/tickets/{ticketId}/messages", "shared", "user", "support/[id]"),
  orgMemberships: e("GET", "/org/memberships", "shared", "user", "workspace resolution after sign-in"),

  // ---- Individual / Family
  emergencyCreate: e("POST", "/emergencies", "user", "user", "sos/review"),
  emergencyList: e("GET", "/emergencies", "user", "user", "sos/history, activity"),
  emergencyGet: e("GET", "/emergencies/{emergencyId}", "user", "user", "sos/[id], home"),
  emergencyCancel: e("POST", "/emergencies/{emergencyId}/cancel", "user", "user", "sos/[id]"),
  emergencyResolve: e("POST", "/emergencies/{emergencyId}/resolve", "user", "user", "sos/[id]"),
  emergencyRecipients: e("GET", "/emergencies/{emergencyId}/recipients", "user", "user", "sos/[id]"),
  emergencyEmailResend: e("POST", "/emergencies/{emergencyId}/resend-email", "user", "user", "sos/[id]"),
  emergencyUpdate: e("POST", "/emergencies/{emergencyId}/updates", "user", "user", "sos/[id] (live location while an SOS is active)"),
  emergencyIncoming: e("GET", "/emergencies/incoming", "user", "user", "safety/alerts, home"),
  emergencyIncomingGet: e("GET", "/emergencies/incoming/{emergencyId}", "user", "user", "safety/alert/[id]"),
  emergencyAcknowledge: e("POST", "/emergencies/{emergencyId}/recipients/{recipientId}/acknowledge", "user", "user", "safety/alert/[id]"),
  sosPrefsGet: e("GET", "/sos-preferences", "user", "user", "safety/protection, safety/org-sharing, SafetyProvider"),
  sosPrefsPut: e("PUT", "/sos-preferences", "user", "user", "safety/protection, safety/org-sharing"),
  entitlements: e("GET", "/profile/entitlements", "user", "user", "vip/index"),
  locationSharesIncoming: e("GET", "/location-shares/incoming", "user", "user", "safety/alerts"),
  subscriptionCreate: e("POST", "/billing/subscriptions", "user", "user", "vip/index"),
  familiesList: e("GET", "/families", "user", "user", "family tab"),
  familyCreate: e("POST", "/families", "user", "user", "family/create"),
  familyGet: e("GET", "/families/{familyId}", "user", "user", "family/[id]"),
  familyRename: e("PATCH", "/families/{familyId}", "user", "user", "family/[id]"),
  familyInvitations: e("GET", "/families/{familyId}/invitations", "user", "user", "family/[id]"),
  familyInvite: e("POST", "/families/{familyId}/invitations", "user", "user", "family/invite"),
  familyInviteRevoke: e("DELETE", "/families/{familyId}/invitations/{invitationId}", "user", "user", "family/[id]"),
  familyMembers: e("GET", "/families/{familyId}/members", "user", "user", "family/[id]"),
  familyMemberRemove: e("DELETE", "/families/{familyId}/members/{memberId}", "user", "user", "family/[id]"),
  familyMemberRole: e("PATCH", "/families/{familyId}/members/{memberId}", "user", "user", "family/[id]"),
  familyLeave: e("POST", "/families/{familyId}/leave", "user", "user", "family/[id]"),
  familyTransfer: e("POST", "/families/{familyId}/transfer-ownership", "user", "user", "family/[id]"),
  familyLocationShares: e("GET", "/families/{familyId}/location-shares", "user", "user", "family/[id]"),
  familyLocationShareCreate: e("POST", "/families/{familyId}/location-shares", "user", "user", "family location sharing"),
  familyLocationShareUpdate: e("PATCH", "/families/{familyId}/location-shares/{shareId}", "user", "user", "family location sharing"),
  familyLocationShareStop: e("DELETE", "/families/{familyId}/location-shares/{shareId}", "user", "user", "family location sharing"),
  familyLocationPost: e("POST", "/families/{familyId}/location-shares/{shareId}/updates", "user", "user", "family location sharing"),
  familyLocations: e("GET", "/families/{familyId}/locations", "user", "user", "family/[id]"),
  familyAlertPreferencesGet: e("GET", "/families/{familyId}/alert-preferences", "user", "user", "family/[id]"),
  familyAlertPreferencesSet: e("PATCH", "/families/{familyId}/alert-preferences", "user", "user", "family/[id]"),
  familySafePlaces: e("GET", "/families/{familyId}/safe-places", "user", "user", "family/[id]/safe-places"),
  familySafePlaceCreate: e("POST", "/families/{familyId}/safe-places", "user", "user", "family/[id]/safe-places"),
  familySafePlaceDelete: e("DELETE", "/families/{familyId}/safe-places/{safePlaceId}", "user", "user", "family/[id]/safe-places"),
  familyJourneys: e("GET", "/families/{familyId}/journeys", "user", "user", "family/[id]/journeys"),
  familyJourneyCreate: e("POST", "/families/{familyId}/journeys", "user", "user", "family/[id]/journeys"),
  familyJourneyUpdate: e("POST", "/families/{familyId}/journeys/{journeyId}/updates", "user", "user", "family journey tracking"),
  familyJourneyState: e("PATCH", "/families/{familyId}/journeys/{journeyId}", "user", "user", "family/[id]/journeys"),
  familyInviteLinkCreate: e("POST", "/families/{familyId}/invite-links", "user", "user", "family/invite-link"),
  familyInviteLinkRevoke: e("DELETE", "/families/{familyId}/invite-links/{linkId}", "user", "user", "family/invite-link"),
  familyJoinCode: e("POST", "/families/join", "user", "user", "family/join"),
  familyIncoming: e("GET", "/families/invitations", "user", "user", "family/invitations"),
  familyAccept: e("POST", "/families/invitations/{invitationId}/accept", "user", "user", "family/invitations"),
  familyDecline: e("POST", "/families/invitations/{invitationId}/decline", "user", "user", "family/invitations"),
  contactsList: e("GET", "/trusted-contacts", "user", "user", "trusted-contacts/index"),
  contactCreate: e("POST", "/trusted-contacts", "user", "user", "trusted-contacts/add"),
  contactUpdate: e("PATCH", "/trusted-contacts/{contactId}", "user", "user", "trusted-contacts/[id]"),
  contactEmailInvitationResend: e("POST", "/trusted-contacts/{contactId}/email-invitation", "user", "user", "trusted-contacts/[id]"),
  contactRemove: e("DELETE", "/trusted-contacts/{contactId}", "user", "user", "trusted-contacts/[id]"),
  contactActivate: e("POST", "/trusted-contacts/{contactId}/activate", "user", "user", "trusted-contacts/[id]"),
  contactIncoming: e("GET", "/trusted-contacts/incoming", "user", "user", "trusted-contacts/incoming"),
  contactAccept: e("POST", "/trusted-contacts/{contactId}/accept", "user", "user", "trusted-contacts/incoming"),
  contactVoiceConsent: e("PATCH", "/trusted-contacts/{contactId}/voice-consent", "user", "user", "trusted-contacts/incoming"),
  contactDecline: e("POST", "/trusted-contacts/{contactId}/decline", "user", "user", "trusted-contacts/incoming"),
  contactLeave: e("POST", "/trusted-contacts/{contactId}/leave", "user", "user", "trusted-contacts/incoming"),
  sharesList: e("GET", "/location-shares", "user", "user", "location/index"),
  shareCreate: e("POST", "/location-shares", "user", "user", "location/start"),
  shareUpdate: e("PATCH", "/location-shares/{shareId}", "user", "user", "location/[id]"),
  shareStop: e("POST", "/location-shares/{shareId}/stop", "user", "user", "location/[id]"),
  shareAccessLog: e("GET", "/location-shares/{shareId}/access-log", "user", "user", "location/[id]"),
  shareLatest: e("GET", "/location-shares/{shareId}/latest", "user", "user", "location/[id], location/view/[id]"),
  shareUpdates: e("POST", "/location-shares/{shareId}/updates", "user", "user", "location sharing session"),
  checkInsList: e("GET", "/check-ins", "user", "user", "check-ins/index, home"),
  checkInCreate: e("POST", "/check-ins", "user", "user", "check-ins/new"),
  checkInUpdate: e("PATCH", "/check-ins/{checkInId}", "user", "user", "check-ins/[id]"),
  checkInCancel: e("POST", "/check-ins/{checkInId}/cancel", "user", "user", "check-ins/[id]"),
  checkInComplete: e("POST", "/check-ins/{checkInId}/complete", "user", "user", "check-ins/[id], home"),
  checkInSnooze: e("POST", "/check-ins/{checkInId}/snooze", "user", "user", "check-ins/[id]"),
  orgNearby: e("GET", "/organizations/nearby", "user", "user", "organizations/index, home"),
  orgPublicGet: e("GET", "/organizations/{organizationId}", "user", "user", "organizations/[id]"),
  orgRequestsList: e("GET", "/organization-requests", "user", "user", "service-requests/index"),
  orgRequestCreate: e("POST", "/organization-requests", "user", "user", "service-requests/new"),
  orgRequestGet: e("GET", "/organization-requests/{requestId}", "user", "user", "service-requests/[id]"),
  orgRequestCancel: e("POST", "/organization-requests/{requestId}/cancel", "user", "user", "service-requests/[id]"),
  incidentsList: e("GET", "/incidents", "user", "user", "incidents/index"),
  incidentCreate: e("POST", "/incidents", "user", "user", "incidents/new"),
  incidentGet: e("GET", "/incidents/{incidentId}", "user", "user", "incidents/[id]"),
  incidentAttach: e("POST", "/incidents/{incidentId}/attachments", "user", "user", "incidents/[id]"),
  incidentInfo: e("POST", "/incidents/{incidentId}/information", "user", "user", "incidents/[id]"),
  aiStatus: e("GET", "/ai/status", "user", "user", "assistant/index"),
  aiConversations: e("GET", "/ai/conversations", "user", "user", "assistant/index"),
  aiCreate: e("POST", "/ai/conversations", "user", "user", "assistant/index"),
  aiGet: e("GET", "/ai/conversations/{conversationId}", "user", "user", "assistant/[id]"),
  aiDelete: e("DELETE", "/ai/conversations/{conversationId}", "user", "user", "assistant/index"),
  aiMessage: e("POST", "/ai/conversations/{conversationId}/messages", "user", "user", "assistant/[id]"),
  emergencyTest: e("POST", "/emergencies/test", "user", "user", "safety/test-mode"),
  placesNearby: e("GET", "/public/emergency-places", "user", "public", "safety/nearby-places"),
  placesGeocode: e("GET", "/public/geocode", "user", "public", "safety/nearby-places"),
  placesReport: e("POST", "/public/emergency-directory/reports", "user", "public", "safety/nearby-places (report a listing)"),
  plansList: e("GET", "/billing/plans", "user", "public", "vip/index"),
  subscriptionsList: e("GET", "/billing/subscriptions", "user", "user", "vip/index"),
  emergencyDetailsGet: e("GET", "/profile/emergency-details", "user", "user", "settings/emergency-details"),
  emergencyDetailsPut: e("PUT", "/profile/emergency-details", "user", "user", "settings/emergency-details"),
  emergencyDetailsDelete: e("DELETE", "/profile/emergency-details", "user", "user", "settings/emergency-details"),
  privacyRequests: e("GET", "/privacy/requests", "user", "user", "settings/privacy"),
  privacyRequestCreate: e("POST", "/privacy/requests", "user", "user", "settings/privacy"),
  privacyRequestCancel: e("POST", "/privacy/requests/{requestId}/cancel", "user", "user", "settings/privacy"),
  privacyDownload: e("POST", "/privacy/requests/{requestId}/download", "user", "user", "settings/privacy"),
  deviceEventsList: e("GET", "/device-events", "user", "user", "safety/device-alerts"),
  deviceEventCreate: e("POST", "/device-events", "user", "user", "SafetyProvider (hardware SOS, crash and fall detection)"),
  deviceEventConfirm: e("POST", "/device-events/{eventId}/confirm", "user", "user", "safety/device-alerts, safety/confirm"),
  deviceEventAutoConfirm: e("POST", "/device-events/{eventId}/auto-confirm", "user", "user", "safety/confirm (countdown reached zero)"),
  deviceEventDismiss: e("POST", "/device-events/{eventId}/dismiss", "user", "user", "safety/device-alerts, safety/confirm"),
  peerAvailabilityGet: e("GET", "/peer-support/availability", "user", "user", "safety/peer-support"),
  peerAvailabilitySet: e("PUT", "/peer-support/availability", "user", "user", "safety/peer-support"),
  peerMatches: e("GET", "/peer-support/matches", "user", "user", "safety/peer-support"),
  peerRequests: e("GET", "/peer-support/requests", "user", "user", "safety/peer-support"),
  peerRequestCreate: e("POST", "/peer-support/requests", "user", "user", "safety/peer-support"),
  peerRequestAccept: e("POST", "/peer-support/requests/{requestId}/accept", "user", "user", "safety/peer-support"),
  peerRequestDecline: e("POST", "/peer-support/requests/{requestId}/decline", "user", "user", "safety/peer-support"),
  peerRequestClose: e("POST", "/peer-support/requests/{requestId}/close", "user", "user", "safety/peer-support"),
  peerBlocks: e("GET", "/peer-support/blocks", "user", "user", "safety/peer-support"),
  peerBlock: e("POST", "/peer-support/blocks", "user", "user", "safety/peer-support"),
  peerUnblock: e("DELETE", "/peer-support/blocks/{userId}", "user", "user", "safety/peer-support"),
  peerReport: e("POST", "/peer-support/reports", "user", "user", "safety/peer-support"),

  // ---- Organization staff (active member of a verified organization)
  orgProfileGet: e("GET", "/org/{organizationId}/profile", "organization", "org-member", "overview, services, organization-profile"),
  orgProfileUpdate: e("PATCH", "/org/{organizationId}/profile", "organization", "org-admin", "services/edit, organization-profile"),
  orgAvailabilitySet: e("PUT", "/org/{organizationId}/availability", "organization", "org-member", "overview, services"),
  orgMembersList: e("GET", "/org/{organizationId}/members", "organization", "org-admin", "team tab"),
  orgMeStatus: e("PUT", "/org/{organizationId}/me/status", "organization", "org-member", "overview, account"),
  orgMeLocation: e("POST", "/org/{organizationId}/me/location", "organization", "org-member", "overview (ambulance units only)"),
  orgCasesList: e("GET", "/org/{organizationId}/cases", "organization", "org-member", "overview, requests tab"),
  orgCaseGet: e("GET", "/org/{organizationId}/cases/{caseId}", "organization", "org-member", "requests/[caseId]"),
  orgCaseAction: e("POST", "/org/{organizationId}/cases/{caseId}/actions/{action}", "organization", "org-member", "requests/[caseId]"),
  orgCaseUpdate: e("POST", "/org/{organizationId}/cases/{caseId}/updates", "organization", "org-member", "requests/[caseId]"),
} as const satisfies Record<string, Endpoint>;

/**
 * Endpoints that exist in the backend and are relevant to mobile, but that the app deliberately does NOT call
 * because the backend contract is incomplete or the feature is out of scope. See docs/API_AUDIT.md (gap IDs).
 */
export const NOT_CONNECTED = [
  { method: "GET", path: "/families/{familyId}/invite-links", gap: "G-NEW", why: "Lists active invitation links; the app shows the one just created and can revoke it, a list screen is not built yet." },
  { method: "POST", path: "/billing/orders", gap: "G-06", why: "Razorpay web checkout; not valid for in-app digital purchases and no store-billing endpoint exists." },
  { method: "POST", path: "/billing/payments/verify", gap: "G-06", why: "Razorpay signature check for the web checkout." },
  { method: "POST", path: "/billing/refund-requests", gap: "G-07", why: "Needs a paymentId but no endpoint lists the user's payments." },
  { method: "POST", path: "/public/organization-applications/status", gap: "OUT-OF-SCOPE", why: "Public-website application workflow; organizations apply on the website." },
] as const;

export function buildPath(ep: Endpoint, params: Record<string, string> = {}): string {
  return ep.path.replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") throw new Error(`Missing path parameter ${key} for ${ep.method} ${ep.path}`);
    return encodeURIComponent(value);
  });
}
