import { ApiClient, type TokenPair } from "./client";
import { EP } from "./endpoint-map";
import type * as T from "./contracts";

/** Thin, typed wrappers. Business rules stay on the server; nothing here decides authorization. */
export function createServices(c: ApiClient) {
  const id = (key: string, value: string) => ({ [key]: value });
  return {
    auth: {
      login: (b: { phone: string; password: string; device: T.DeviceInput }) => c.call<T.LoginResult>(EP.login, { body: b }),
      register: (b: { phone: string; displayName: string; password: string; proof: string; device: T.DeviceInput }) => c.call<T.LoginResult>(EP.register, { body: b }),
      otpRequest: (phone: string) => c.call<T.OtpRequested>(EP.otpRequest, { body: { target: phone, purpose: "register" } }),
      otpVerify: (phone: string, otp: string) => c.call<T.OtpVerified>(EP.otpVerify, { body: { target: phone, purpose: "register", otp } }),
      forgot: (phone: string) => c.call<{ requested: boolean; expiresInSeconds?: number }>(EP.passwordForgot, { body: { phone } }),
      reset: (b: { phone: string; otp: string; newPassword: string }) => c.call<{ reset: boolean; message: string }>(EP.passwordReset, { body: b }),
      session: () => c.call<T.SessionInfo>(EP.sessionGet),
      logout: () => c.call<{ loggedOut: boolean }>(EP.sessionLogout),
      logoutAll: () => c.call<{ sessionsRevoked: boolean }>(EP.logoutAll),
      memberships: () => c.call<T.Items<T.Membership>>(EP.orgMemberships),
    },
    devices: {
      list: () => c.call<T.Items<T.DeviceDto>>(EP.devicesList),
      revoke: (deviceId: string) => c.call<{ revoked: boolean }>(EP.deviceRevoke, { params: id("deviceId", deviceId) }),
      sync: (b: { appVersion?: string; osVersion?: string; label?: string }) => c.call<T.DeviceDto>(EP.deviceUpdate, { params: { deviceId: "current" }, body: b }),
      setPushToken: (token: string) => c.call<{ registered: boolean }>(EP.pushTokenSet, { params: { deviceId: "current" }, body: { provider: "fcm", token } }),
      clearPushToken: () => c.call<{ registered: boolean }>(EP.pushTokenDelete, { params: { deviceId: "current" } }),
    },
    notifications: {
      list: (q: { cursor?: string | null; unread?: boolean }) => c.call<T.Paged<T.NotificationDto>>(EP.notificationsList, { query: { cursor: q.cursor, unread: q.unread ? "true" : undefined, limit: 25 } }),
      unread: () => c.call<{ unread: number }>(EP.notificationsUnread),
      markRead: (b: { all: true } | { ids: string[] }) => c.call<{ updated: number }>(EP.notificationsRead, { body: b }),
      remove: (notificationId: string) => c.call<{ deleted: boolean }>(EP.notificationDelete, { params: id("notificationId", notificationId) }),
      prefs: () => c.call<{ preferences: T.NotificationPreferences }>(EP.notifPrefsGet),
      setPrefs: (preferences: T.NotificationPreferences) => c.call<{ preferences: T.NotificationPreferences }>(EP.notifPrefsSet, { body: { preferences } }),
    },
    profile: {
      get: () => c.call<T.Profile>(EP.profileGet),
      update: (displayName: string) => c.call<T.Profile>(EP.profileUpdate, { body: { displayName } }),
      uploadAvatar: (form: FormData) => c.call<{ avatarUrl: string; filename: string; contentType: string; size: number }>(EP.profileAvatarUpload, { form, timeoutMs: 60_000 }),
      emailRequest: (email: string) => c.call<{ requested: boolean }>(EP.emailRequest, { body: { email } }),
      emailVerify: (email: string, otp: string) => c.call<{ verified: boolean; email: string }>(EP.emailVerify, { body: { email, otp } }),
      phoneRequest: (phone: string) => c.call<{ requested: boolean; expiresInSeconds: number }>(EP.phoneRequest, { body: { phone } }),
      phoneVerify: (phone: string, otp: string) => c.call<{ updated: boolean; phone: string }>(EP.phoneVerify, { body: { phone, otp } }),
      emergencyDetails: () => c.call<T.EmergencyDetails>(EP.emergencyDetailsGet),
      saveEmergencyDetails: (b: T.EmergencyDetails) => c.call<{ saved: boolean }>(EP.emergencyDetailsPut, { body: b }),
      deleteEmergencyDetails: () => c.call<{ deleted: boolean }>(EP.emergencyDetailsDelete),
    },
    orgApplications: {
      list: () => c.call<T.OrganizationApplications>(EP.orgApplicationsList),
      create: (b: { organizationName: string; category: string; contactEmail: string; address: string; services: string[]; declaration: true }) =>
        c.call<{ id: string; organizationName: string; state: T.OrganizationApplicationState; createdAt: string; updatedAt: string }>(EP.orgApplicationCreate, { body: b }),
      link: (applicationId: string) => c.call<{ organizationId: string; linked: true }>(EP.orgApplicationLink, { params: id("applicationId", applicationId), body: {} }),
    },
    privacy: {
      consents: () => c.call<T.ConsentState>(EP.consentsGet),
      record: (b: { type: T.ConsentType; version: string; granted: boolean }) => c.call<{ id: string; type: T.ConsentType; granted: boolean }>(EP.consentRecord, { body: b }),
      requests: (cursor?: string | null) => c.call<T.Paged<T.PrivacyRequestDto>>(EP.privacyRequests, { query: { cursor } }),
      createRequest: (b: { type: "export" | "deletion"; reason?: string; password: string }) => c.call<T.PrivacyRequestDto & { repeated?: boolean }>(EP.privacyRequestCreate, { body: b }),
      cancelRequest: (requestId: string) => c.call<{ id: string; state: string }>(EP.privacyRequestCancel, { params: id("requestId", requestId) }),
      download: (requestId: string, password: string) => c.call<unknown>(EP.privacyDownload, { params: id("requestId", requestId), body: { password }, timeoutMs: 60_000 }),
    },
    support: {
      list: (cursor?: string | null) => c.call<T.Paged<T.TicketListItem>>(EP.supportList, { query: { cursor } }),
      create: (b: { category: string; subject: string; message?: string }) => c.call<{ id: string; status: string }>(EP.supportCreate, { body: b }),
      get: (ticketId: string) => c.call<T.TicketDetail>(EP.supportGet, { params: id("ticketId", ticketId) }),
      reply: (ticketId: string, body: string) => c.call<{ id: string }>(EP.supportReply, { params: id("ticketId", ticketId), body: { body } }),
    },
    emergencies: {
      create: (b: T.EmergencyInput, idempotencyKey: string) => c.call<T.EmergencyCreated>(EP.emergencyCreate, { body: b, idempotencyKey }),
      list: (cursor?: string | null) => c.call<T.Paged<T.EmergencyListItem>>(EP.emergencyList, { query: { cursor } }),
      get: (emergencyId: string) => c.call<T.EmergencyDetail>(EP.emergencyGet, { params: id("emergencyId", emergencyId) }),
      cancel: (emergencyId: string, reason: string) => c.call<{ id: string; state: string; notifiedCount: number }>(EP.emergencyCancel, { params: id("emergencyId", emergencyId), body: { reason } }),
      resolve: (emergencyId: string) => c.call<{ id: string; state: string; notifiedCount: number }>(EP.emergencyResolve, { params: id("emergencyId", emergencyId), body: {} }),
      recipients: (emergencyId: string) => c.call<T.Items<T.EmergencyRecipientDto>>(EP.emergencyRecipients, { params: id("emergencyId", emergencyId) }),
      resendEmail: (emergencyId: string) => c.call<{ queued: number; expiresAt: string }>(EP.emergencyEmailResend, { params: id("emergencyId", emergencyId), body: {} }),
      postLocation: (emergencyId: string, location: T.Coordinates) => c.call<{ recorded: boolean; at: string }>(EP.emergencyUpdate, { params: id("emergencyId", emergencyId), body: { location }, timeoutMs: 10_000 }),
      incoming: () => c.call<T.Items<T.IncomingAlertItem> & { notice: string }>(EP.emergencyIncoming),
      incomingGet: (emergencyId: string) => c.call<T.IncomingAlertDetail>(EP.emergencyIncomingGet, { params: id("emergencyId", emergencyId) }),
      acknowledge: (emergencyId: string, recipientId: string, status: "seen" | "safe" | "needs-help") => c.call<{ id: string; state: string; response: string }>(EP.emergencyAcknowledge, { params: { emergencyId, recipientId }, body: { status } }),
    },
    families: {
      list: () => c.call<T.Items<T.FamilySummary>>(EP.familiesList),
      create: (name: string) => c.call<{ id: string; name: string }>(EP.familyCreate, { body: { name } }),
      get: (familyId: string) => c.call<T.FamilyDetail>(EP.familyGet, { params: id("familyId", familyId) }),
      rename: (familyId: string, name: string) => c.call<{ id: string; name: string }>(EP.familyRename, { params: id("familyId", familyId), body: { name } }),
      members: (familyId: string) => c.call<T.Items<T.FamilyMemberDto>>(EP.familyMembers, { params: id("familyId", familyId) }),
      invitations: (familyId: string) => c.call<T.Items<T.FamilyInvitationDto>>(EP.familyInvitations, { params: id("familyId", familyId) }),
      invite: (familyId: string, b: { phone: string; role: "admin" | "member" }) => c.call<{ id: string; state: string; expiresAt: string; registeredUser?: boolean; delivery?: string; repeated?: boolean }>(EP.familyInvite, { params: id("familyId", familyId), body: b }),
      revokeInvite: (familyId: string, invitationId: string) => c.call<{ revoked: boolean }>(EP.familyInviteRevoke, { params: { familyId, invitationId } }),
      removeMember: (familyId: string, memberId: string) => c.call<{ removed: boolean }>(EP.familyMemberRemove, { params: { familyId, memberId } }),
      setRole: (familyId: string, memberId: string, role: "admin" | "member") => c.call<{ id: string; role: string }>(EP.familyMemberRole, { params: { familyId, memberId }, body: { role } }),
      leave: (familyId: string) => c.call<{ left: boolean }>(EP.familyLeave, { params: id("familyId", familyId), body: {} }),
      transfer: (familyId: string, b: { memberId: string; password: string }) => c.call<{ transferred: boolean }>(EP.familyTransfer, { params: id("familyId", familyId), body: b }),
      locationShares: (familyId: string) => c.call<T.Items<T.FamilyLocationShareDto>>(EP.familyLocationShares, { params: id("familyId", familyId) }),
      createLocationShare: (familyId: string, b: { recipientIds: string[]; consentVersion: string; precision: T.SharePrecision; expiresInMinutes: number; initialPoint: T.Coordinates }) =>
        c.call<{ id: string; state: T.ShareState; precision: T.SharePrecision; expiresAt: string }>(EP.familyLocationShareCreate, { params: id("familyId", familyId), body: b }),
      updateLocationShare: (familyId: string, shareId: string, b: { state?: "active" | "paused"; precision?: T.SharePrecision }) =>
        c.call<{ id: string; state: T.ShareState; precision: T.SharePrecision; latestPointCleared: boolean }>(EP.familyLocationShareUpdate, { params: { familyId, shareId }, body: b }),
      stopLocationShare: (familyId: string, shareId: string) =>
        c.call<{ id: string; state: T.ShareState }>(EP.familyLocationShareStop, { params: { familyId, shareId }, body: {} }),
      postLocation: (familyId: string, shareId: string, point: T.Coordinates) =>
        c.call<{ updated: boolean; capturedAt: string }>(EP.familyLocationPost, { params: { familyId, shareId }, body: point, timeoutMs: 10_000 }),
      locations: (familyId: string) => c.call<T.Items<T.FamilyLocationItem>>(EP.familyLocations, { params: id("familyId", familyId) }),
      alertPreferences: (familyId: string) => c.call<T.FamilyAlertPreferences>(EP.familyAlertPreferencesGet, { params: id("familyId", familyId) }),
      setAlertPreferences: (familyId: string, b: Partial<T.FamilyAlertPreferences>) =>
        c.call<T.FamilyAlertPreferences>(EP.familyAlertPreferencesSet, { params: id("familyId", familyId), body: b }),
      safePlaces: (familyId: string) => c.call<T.Items<T.FamilySafePlaceDto>>(EP.familySafePlaces, { params: id("familyId", familyId) }),
      createSafePlace: (familyId: string, b: { name: string; category: T.FamilySafePlaceDto["category"]; recipientIds: string[]; precision: T.SharePrecision; lat: number; lng: number; radiusMeters: number; consentVersion: string }) =>
        c.call<{ id: string; category: T.FamilySafePlaceDto["category"]; precision: T.SharePrecision }>(EP.familySafePlaceCreate, { params: id("familyId", familyId), body: b }),
      deleteSafePlace: (familyId: string, safePlaceId: string) =>
        c.call<{ id: string; removed: boolean }>(EP.familySafePlaceDelete, { params: { familyId, safePlaceId } }),
      journeys: (familyId: string) => c.call<T.Items<T.FamilyJourneyDto>>(EP.familyJourneys, { params: id("familyId", familyId) }),
      createJourney: (familyId: string, b: { destination: string; recipientIds: string[]; consentVersion: string; precision: T.SharePrecision; etaAt: string; expiresInMinutes: number; initialPoint: T.Coordinates }) =>
        c.call<{ id: string; state: T.FamilyJourneyDto["state"]; expiresAt: string }>(EP.familyJourneyCreate, { params: id("familyId", familyId), body: b }),
      postJourneyLocation: (familyId: string, journeyId: string, point: T.Coordinates) =>
        c.call<{ updated: boolean; capturedAt: string }>(EP.familyJourneyUpdate, { params: { familyId, journeyId }, body: point, timeoutMs: 10_000 }),
      setJourneyState: (familyId: string, journeyId: string, state: "completed" | "cancelled") =>
        c.call<{ id: string; state: T.FamilyJourneyDto["state"] }>(EP.familyJourneyState, { params: { familyId, journeyId }, body: { state } }),
      incoming: () => c.call<T.Items<T.IncomingFamilyInvitation>>(EP.familyIncoming),
      accept: (invitationId: string) => c.call<{ familyId: string; joined: boolean; role: string }>(EP.familyAccept, { params: id("invitationId", invitationId), body: {} }),
      decline: (invitationId: string) => c.call<{ invitationId: string; declined: boolean }>(EP.familyDecline, { params: id("invitationId", invitationId), body: {} }),
    },
    contacts: {
      list: (cursor?: string | null) => c.call<T.Paged<T.TrustedContactDto>>(EP.contactsList, { query: { cursor } }),
      create: (b: { name: string; phone: string; email?: string; relationship?: string }) => c.call<T.ContactCreated>(EP.contactCreate, { body: b }),
      update: (contactId: string, b: { name?: string; relationship?: string; email?: string | null }) => c.call<{ id: string; email: string | null; emailConsent: boolean; emailDelivery: string }>(EP.contactUpdate, { params: id("contactId", contactId), body: b }),
      resendEmailInvitation: (contactId: string) => c.call<{ id: string; delivery: "queued"; expiresAt: string }>(EP.contactEmailInvitationResend, { params: id("contactId", contactId), body: {} }),
      remove: (contactId: string) => c.call<{ removed: boolean }>(EP.contactRemove, { params: id("contactId", contactId) }),
      activate: (contactId: string, reason: string) => c.call<{ id: string; state: string }>(EP.contactActivate, { params: id("contactId", contactId), body: { consent: true, reason } }),
      incoming: (state: "invited" | "active") => c.call<T.Items<T.IncomingContact>>(EP.contactIncoming, { query: { state } }),
      accept: (contactId: string, voiceConsent = false) => c.call<{ id: string; state: string; voiceConsent: boolean }>(EP.contactAccept, { params: id("contactId", contactId), body: { consent: true, voiceConsent } }),
      setVoiceConsent: (contactId: string, voiceConsent: boolean) => c.call<{ id: string; voiceConsent: boolean }>(EP.contactVoiceConsent, { params: id("contactId", contactId), body: { voiceConsent } }),
      decline: (contactId: string) => c.call<{ state: string }>(EP.contactDecline, { params: id("contactId", contactId), body: {} }),
      leave: (contactId: string) => c.call<{ left: boolean }>(EP.contactLeave, { params: id("contactId", contactId), body: {} }),
    },
    sos: {
      preferences: () => c.call<T.SosPreferences>(EP.sosPrefsGet),
      savePreferences: (b: T.SosPreferencesInput) => c.call<T.SosPreferences>(EP.sosPrefsPut, { body: b }),
    },
    location: {
      incoming: () => c.call<T.Items<T.IncomingShareItem>>(EP.locationSharesIncoming),
      list: (cursor?: string | null) => c.call<T.Paged<T.LocationShareDto>>(EP.sharesList, { query: { cursor } }),
      create: (b: { purpose: string; recipientIds: string[]; consentVersion: string; precision: T.SharePrecision; expiresInMinutes: number }) => c.call<{ id: string; state: string; expiresAt: string; precision: T.SharePrecision }>(EP.shareCreate, { body: b }),
      update: (shareId: string, b: { state?: "active" | "paused"; precision?: T.SharePrecision; extendByMinutes?: number }) => c.call<{ id: string; state: T.ShareState; precision: T.SharePrecision; expiresAt: string }>(EP.shareUpdate, { params: id("shareId", shareId), body: b }),
      stop: (shareId: string) => c.call<{ id: string; state: string }>(EP.shareStop, { params: id("shareId", shareId), body: {} }),
      accessLog: (shareId: string) => c.call<T.Items<T.AccessLogEntry>>(EP.shareAccessLog, { params: id("shareId", shareId) }),
      latest: (shareId: string) => c.call<T.ShareLatest>(EP.shareLatest, { params: id("shareId", shareId) }),
      postUpdate: (shareId: string, point: T.Coordinates) => c.call<{ updated: boolean; capturedAt: string }>(EP.shareUpdates, { params: id("shareId", shareId), body: point }),
    },
    checkIns: {
      list: (q: { state?: string; cursor?: string | null }) => c.call<T.Paged<T.CheckInDto>>(EP.checkInsList, { query: q }),
      create: (b: { title: string; dueAt: string; graceMinutes: number; familyId?: string; familyRecipientIds?: string[] }) => c.call<{ id: string; state: string; dueAt: string; familyRecipientCount: number }>(EP.checkInCreate, { body: b }),
      update: (checkInId: string, b: { title?: string; dueAt?: string; graceMinutes?: number }) => c.call<{ id: string; state: string; dueAt: string }>(EP.checkInUpdate, { params: id("checkInId", checkInId), body: b }),
      cancel: (checkInId: string) => c.call<{ state: string }>(EP.checkInCancel, { params: id("checkInId", checkInId), body: {} }),
      complete: (checkInId: string, note?: string) => c.call<{ id: string; state: string; completedAt: string }>(EP.checkInComplete, { params: id("checkInId", checkInId), body: note ? { note } : {} }),
      snooze: (checkInId: string, minutes: number) => c.call<{ id: string; state: string; dueAt: string; snoozesLeft: number }>(EP.checkInSnooze, { params: id("checkInId", checkInId), body: { minutes } }),
    },
    organizations: {
      nearby: (q: { lat: number; lng: number; radiusKm?: number; type?: T.OrgType }) => c.call<T.NearbyResult>(EP.orgNearby, { query: q }),
      get: (organizationId: string) => c.call<T.OrgPublic>(EP.orgPublicGet, { params: id("organizationId", organizationId) }),
      requests: (cursor?: string | null) => c.call<T.Paged<T.OrgRequestListItem>>(EP.orgRequestsList, { query: { cursor } }),
      createRequest: (b: T.OrgRequestInput, idempotencyKey: string) => c.call<{ id: string; state: string; repeated?: boolean; disclaimer: string }>(EP.orgRequestCreate, { body: b, idempotencyKey }),
      request: (requestId: string) => c.call<T.OrgRequestDetail>(EP.orgRequestGet, { params: id("requestId", requestId) }),
      cancelRequest: (requestId: string) => c.call<{ id: string; state: string }>(EP.orgRequestCancel, { params: id("requestId", requestId), body: {} }),
    },
    incidents: {
      list: (cursor?: string | null) => c.call<T.Paged<T.IncidentListItem>>(EP.incidentsList, { query: { cursor } }),
      create: (b: { category: string; description: string }) => c.call<{ id: string; status: string }>(EP.incidentCreate, { body: { ...b, consentDeclaration: true } }),
      get: (incidentId: string) => c.call<T.IncidentDetail>(EP.incidentGet, { params: id("incidentId", incidentId) }),
      attach: (incidentId: string, form: FormData) => c.call<T.AttachmentResult>(EP.incidentAttach, { params: id("incidentId", incidentId), form, timeoutMs: 60_000 }),
      addInfo: (incidentId: string, text: string) => c.call<{ status: string }>(EP.incidentInfo, { params: id("incidentId", incidentId), body: { text } }),
    },
    ai: {
      status: () => c.call<T.AiStatus>(EP.aiStatus),
      list: (cursor?: string | null) => c.call<T.Paged<T.AiConversationItem>>(EP.aiConversations, { query: { cursor } }),
      create: (title?: string) => c.call<{ id: string; state: string }>(EP.aiCreate, { body: title ? { title } : {} }),
      get: (conversationId: string) => c.call<T.AiConversationDetail>(EP.aiGet, { params: id("conversationId", conversationId) }),
      remove: (conversationId: string) => c.call<unknown>(EP.aiDelete, { params: id("conversationId", conversationId) }),
      send: (conversationId: string, message: string) => c.call<T.AiReply>(EP.aiMessage, { params: id("conversationId", conversationId), body: { message }, timeoutMs: 35_000 }),
    },
    familyLinks: {
      create: (familyId: string) => c.call<T.FamilyInviteLinkCreated>(EP.familyInviteLinkCreate, { params: { familyId }, body: {} }),
      revoke: (familyId: string, linkId: string) => c.call<{ revoked: boolean }>(EP.familyInviteLinkRevoke, { params: { familyId, linkId } }),
      join: (code: string) => c.call<T.FamilyJoinResult>(EP.familyJoinCode, { body: { code } }),
    },
    emergencyTest: { run: (hasLocation: boolean) => c.call<T.TestModeReport>(EP.emergencyTest, { body: { hasLocation } }) },
    places: {
      nearby: (q: { lat: number; lng: number; radiusKm: number; types: T.PlaceCategory[] }) => c.call<T.NearbyPlacesResult>(EP.placesNearby, { query: { lat: q.lat, lng: q.lng, radiusKm: q.radiusKm, types: q.types.join(",") }, timeoutMs: 25_000 }),
      geocode: (q: string) => c.call<T.GeocodeResult>(EP.placesGeocode, { query: { q } }),
      report: (b: { place: T.OsmPlace; reason: T.PlaceReportReason; description?: string }) => c.call<{ id: string; status: string }>(EP.placesReport, { body: { external: { id: b.place.id, name: b.place.name, category: b.place.category, lat: b.place.location.lat, lng: b.place.location.lng }, reason: b.reason, description: b.description, consent: true } }),
    },
    billing: {
      plans: () => c.call<T.PlansResult>(EP.plansList),
      subscriptions: () => c.call<T.Items<T.SubscriptionDto>>(EP.subscriptionsList),
      entitlements: () => c.call<T.EntitlementsResult>(EP.entitlements),
      subscribe: (planId: string) => c.call<T.SubscriptionCheckout>(EP.subscriptionCreate, { body: { planId } }),
    },
    deviceEvents: {
      list: (cursor?: string | null) => c.call<T.Paged<T.DeviceEventDto>>(EP.deviceEventsList, { query: { cursor } }),
      create: (b: T.DeviceEventInput, idempotencyKey: string) => c.call<T.DeviceEventCreated>(EP.deviceEventCreate, { body: b, idempotencyKey, timeoutMs: 10_000 }),
      autoConfirm: (eventId: string) => c.call<{ state: string; action: string; emergencyId?: string }>(EP.deviceEventAutoConfirm, { params: id("eventId", eventId), body: {}, timeoutMs: 10_000 }),
      confirm: (eventId: string, note?: string) => c.call<unknown>(EP.deviceEventConfirm, { params: id("eventId", eventId), body: note ? { note } : {} }),
      dismiss: (eventId: string) => c.call<{ state: string }>(EP.deviceEventDismiss, { params: id("eventId", eventId), body: {} }),
    },
    protectionActivity: {
      update: (body: T.ProtectionActivityInput) => c.call<{ synced: boolean }>(EP.protectionActivityPut, { body }),
      clear: () => c.call<{ cleared: boolean }>(EP.protectionActivityDelete),
    },
    peerSupport: {
      availability: () => c.call<T.PeerSupportAvailability>(EP.peerAvailabilityGet),
      setAvailability: (b: { available: boolean; adultAttestation?: true; topics?: T.PeerSupportTopic[]; location?: Pick<T.Coordinates, "lat" | "lng"> }) =>
        c.call<{ available: boolean; topics?: T.PeerSupportTopic[]; availableUntil?: string; locationPrecision?: "coarse" }>(EP.peerAvailabilitySet, { body: b }),
      matches: (q: { topic: T.PeerSupportTopic; lat: number; lng: number; radiusKm?: number }) =>
        c.call<{ items: T.PeerSupportMatch[]; radiusKm: number; notice: string }>(EP.peerMatches, { query: q }),
      requests: () => c.call<T.Items<T.PeerSupportRequestDto>>(EP.peerRequests),
      request: (b: { supporterId: string; topic: T.PeerSupportTopic; location: Pick<T.Coordinates, "lat" | "lng">; radiusKm: number }) =>
        c.call<{ id: string; status: "pending"; expiresAt: string }>(EP.peerRequestCreate, { body: b }),
      accept: (requestId: string) => c.call<{ id: string; status: "accepted"; expiresAt: string }>(EP.peerRequestAccept, { params: id("requestId", requestId), body: {} }),
      decline: (requestId: string) => c.call<{ id: string; status: "declined" }>(EP.peerRequestDecline, { params: id("requestId", requestId), body: {} }),
      close: (requestId: string) => c.call<{ id: string; status: "closed" }>(EP.peerRequestClose, { params: id("requestId", requestId), body: {} }),
      blocks: () => c.call<T.Items<T.PeerSupportBlockDto>>(EP.peerBlocks),
      block: (userId: string) => c.call<{ blocked: boolean }>(EP.peerBlock, { body: { userId } }),
      unblock: (userId: string) => c.call<{ unblocked: boolean }>(EP.peerUnblock, { params: id("userId", userId) }),
      report: (b: { requestId: string; category: T.PeerSupportReportCategory; details?: string }) =>
        c.call<{ id: string; status: "new"; userBlocked: true }>(EP.peerReport, { body: b }),
    },
    org: {
      profile: (orgId: string) => c.call<T.OrgProfile>(EP.orgProfileGet, { params: id("organizationId", orgId) }),
      updateProfile: (orgId: string, b: T.OrgProfilePatch) => c.call<{ updated: boolean }>(EP.orgProfileUpdate, { params: id("organizationId", orgId), body: b }),
      setAvailability: (orgId: string, b: T.AvailabilityInput) => c.call<{ state: string }>(EP.orgAvailabilitySet, { params: id("organizationId", orgId), body: b }),
      members: (orgId: string) => c.call<T.Items<T.OrgMemberDto>>(EP.orgMembersList, { params: id("organizationId", orgId) }),
      setMyStatus: (orgId: string, availability: T.MemberAvailability) => c.call<{ availability: string }>(EP.orgMeStatus, { params: id("organizationId", orgId), body: { availability } }),
      postMyLocation: (orgId: string, point: T.Coordinates) => c.call<{ recorded: boolean }>(EP.orgMeLocation, { params: id("organizationId", orgId), body: point }),
      cases: (orgId: string, q: { state?: string; mine?: boolean; cursor?: string | null; limit?: number }) => c.call<T.Paged<T.CaseListItem>>(EP.orgCasesList, { params: id("organizationId", orgId), query: { state: q.state, mine: q.mine ? "true" : undefined, cursor: q.cursor, limit: q.limit } }),
      caseDetail: (orgId: string, caseId: string) => c.call<T.CaseDetail>(EP.orgCaseGet, { params: { organizationId: orgId, caseId } }),
      caseAction: (orgId: string, caseId: string, action: T.CaseAction["key"], b: { reason?: string; messageToRequester?: string }) => c.call<{ id: string; state: string }>(EP.orgCaseAction, { params: { organizationId: orgId, caseId, action }, body: b }),
      caseUpdate: (orgId: string, caseId: string, b: T.CaseUpdateInput) => c.call<{ id: string }>(EP.orgCaseUpdate, { params: { organizationId: orgId, caseId }, body: b }),
    },
  };
}
export type Services = ReturnType<typeof createServices>;
export type { TokenPair };
