import "server-only";
import {
  CheckIn, ConsentRecord, Device, Emergency, EmergencyDetail, Family, FamilyLocationShare, FamilyMember, FamilySafePlace, Incident, LocationShare, NotificationPreference,
  Payment, PeerSupportBlock, PeerSupportProfile, PeerSupportReport, PeerSupportRequest, Subscription, SupportTicket, TrustedContact, User,
} from "@/server/db/models";
import { decryptSecret } from "@/server/security/mfa";

/* eslint-disable @typescript-eslint/no-explicit-any */
const iso = (value: unknown) => (value instanceof Date ? value.toISOString() : null);
const LIMIT = 1000;

/** The person's own data, assembled from explicit allowlists. Secrets, hashes and other people's contact data are excluded. */
export async function buildUserExport(userId: string) {
  const [user, consents, contacts, memberships, emergencies, checkIns, shares, familyLocationShares, familySafePlaces, devices, tickets, incidents, payments, subscriptions, prefs, detail, peerProfile, peerRequests, peerBlocks, peerReports] = await Promise.all([
    User.findById(userId).select("displayName phone email vipActive createdAt").lean() as Promise<any>,
    ConsentRecord.find({ userId }).sort({ createdAt: 1 }).limit(LIMIT).lean() as Promise<any[]>,
    TrustedContact.find({ ownerId: userId }).select("name relationship state consent createdAt").limit(LIMIT).lean() as Promise<any[]>,
    FamilyMember.find({ userId }).select("familyId role state joinedAt").limit(LIMIT).lean() as Promise<any[]>,
    Emergency.find({ ownerId: userId }).sort({ createdAt: -1 }).limit(LIMIT).lean() as Promise<any[]>,
    CheckIn.find({ ownerId: userId }).sort({ createdAt: -1 }).limit(LIMIT).lean() as Promise<any[]>,
    LocationShare.find({ ownerId: userId }).sort({ createdAt: -1 }).limit(LIMIT).lean() as Promise<any[]>,
    FamilyLocationShare.find({ ownerId: userId }).sort({ createdAt: -1 }).limit(LIMIT).lean() as Promise<any[]>,
    FamilySafePlace.find({ ownerId: userId }).sort({ createdAt: -1 }).limit(LIMIT).lean() as Promise<any[]>,
    Device.find({ userId }).select("platform label appVersion lastSeenAt revokedAt createdAt").limit(100).lean() as Promise<any[]>,
    SupportTicket.find({ requesterId: userId }).select("subject category status createdAt").limit(LIMIT).lean() as Promise<any[]>,
    Incident.find({ reporterId: userId }).select("category description status createdAt").limit(LIMIT).lean() as Promise<any[]>,
    Payment.find({ userId }).select("amountPaise currency status createdAt").limit(LIMIT).lean() as Promise<any[]>,
    Subscription.find({ userId }).select("status currentPeriodStart currentPeriodEnd createdAt").limit(100).lean() as Promise<any[]>,
    NotificationPreference.findOne({ ownerId: userId }).lean() as Promise<any>,
    EmergencyDetail.findOne({ userId }).select("+payloadEncrypted shareWithOrganizations").lean() as Promise<any>,
    PeerSupportProfile.findOne({ userId }).select("available topics availableUntil adultAttestedAt").lean() as Promise<any>,
    PeerSupportRequest.find({ $or: [{ requesterId: userId }, { supporterId: userId }] }).sort({ createdAt: -1 }).limit(LIMIT).select("requesterId supporterId topic status acceptedAt respondedAt expiresAt createdAt").lean() as Promise<any[]>,
    PeerSupportBlock.find({ blockerId: userId }).sort({ createdAt: -1 }).limit(LIMIT).select("createdAt").lean() as Promise<any[]>,
    PeerSupportReport.find({ reporterId: userId }).sort({ createdAt: -1 }).limit(LIMIT).select("category details status createdAt").lean() as Promise<any[]>,
  ]);
  const families = await Family.find({ _id: { $in: memberships.map((m) => m.familyId) } }).select("name").lean() as any[];
  const familyNames = new Map(families.map((f) => [String(f._id), f.name]));
  let emergencyDetails: unknown = null;
  if (detail?.payloadEncrypted) { try { emergencyDetails = { ...JSON.parse(decryptSecret(detail.payloadEncrypted)), shareWithOrganizations: detail.shareWithOrganizations }; } catch { emergencyDetails = null; } }

  return {
    generatedAt: new Date().toISOString(),
    notes: "Contact phone numbers of other people, passwords, tokens and security secrets are not included.",
    profile: user && { displayName: user.displayName, phone: user.phone, email: user.email ?? null, vipActive: Boolean(user.vipActive), createdAt: iso(user.createdAt) },
    consents: consents.map((c) => ({ type: c.type, version: c.version, granted: c.granted, at: iso(c.createdAt) })),
    trustedContacts: contacts.map((c) => ({ name: c.name, relationship: c.relationship, state: c.state, consent: c.consent, createdAt: iso(c.createdAt) })),
    families: memberships.map((m) => ({ family: familyNames.get(String(m.familyId)) ?? null, role: m.role, state: m.state, joinedAt: iso(m.joinedAt) })),
    emergencies: emergencies.map((e) => ({ category: e.category, state: e.state, note: e.note ?? null, cancellationReason: e.cancellationReason ?? null, locationSnapshot: e.locationSnapshot ?? null, createdAt: iso(e.createdAt) })),
    checkIns: checkIns.map((c) => ({ title: c.title, state: c.state, dueAt: iso(c.dueAt), completedAt: iso(c.completedAt) })),
    locationShares: shares.map((s) => ({ purpose: s.purpose, precision: s.precision, state: s.state, recipientCount: s.recipientIds?.length ?? 0, expiresAt: iso(s.expiresAt), createdAt: iso(s.createdAt) })),
    familyLocationShares: familyLocationShares.map((s) => ({
      family: familyNames.get(String(s.familyId)) ?? null,
      precision: s.precision,
      state: s.state,
      recipientCount: s.recipientIds?.length ?? 0,
      expiresAt: iso(s.expiresAt),
      createdAt: iso(s.createdAt),
      latestPoint: s.latestPoint ? { lat: s.latestPoint.lat, lng: s.latestPoint.lng, accuracy: s.latestPoint.accuracy ?? null, capturedAt: iso(s.latestPoint.capturedAt) } : null,
    })),
    familySafePlaces: familySafePlaces.map((p) => ({
      family: familyNames.get(String(p.familyId)) ?? null,
      name: p.name ?? null,
      category: p.category ?? null,
      precision: p.precision,
      state: p.state,
      lat: p.lat ?? null,
      lng: p.lng ?? null,
      radiusMeters: p.radiusMeters ?? null,
      recipientCount: p.recipientIds?.length ?? 0,
      createdAt: iso(p.createdAt),
    })),
    devices: devices.map((d) => ({ platform: d.platform, label: d.label ?? null, appVersion: d.appVersion ?? null, lastSeenAt: iso(d.lastSeenAt), signedOut: Boolean(d.revokedAt) })),
    supportTickets: tickets.map((t) => ({ subject: t.subject, category: t.category, status: t.status, createdAt: iso(t.createdAt) })),
    incidentReports: incidents.map((i) => ({ category: i.category, description: i.description, status: i.status, createdAt: iso(i.createdAt) })),
    payments: payments.map((p) => ({ amountPaise: p.amountPaise, currency: p.currency, status: p.status, createdAt: iso(p.createdAt) })),
    subscriptions: subscriptions.map((s) => ({ status: s.status, currentPeriodStart: iso(s.currentPeriodStart), currentPeriodEnd: iso(s.currentPeriodEnd) })),
    notificationPreferences: prefs?.preferences ?? {},
    emergencyDetails,
    peerSupport: {
      availability: peerProfile ? { enabled: Boolean(peerProfile.available), topics: peerProfile.topics ?? [], expiresAt: iso(peerProfile.availableUntil), adultAttestedAt: iso(peerProfile.adultAttestedAt) } : null,
      requests: peerRequests.map((item) => ({
        direction: String(item.requesterId) === userId ? "outgoing" : "incoming",
        topic: item.topic,
        status: item.status,
        acceptedAt: iso(item.acceptedAt),
        respondedAt: iso(item.respondedAt),
        expiresAt: iso(item.expiresAt),
        createdAt: iso(item.createdAt),
      })),
      blockedPeers: peerBlocks.map((item) => ({ blockedAt: iso(item.createdAt) })),
      reportsSubmitted: peerReports.map((item) => ({ category: item.category, details: item.details ?? null, status: item.status, createdAt: iso(item.createdAt) })),
    },
  };
}
