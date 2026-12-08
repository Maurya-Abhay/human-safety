import "server-only";
import { randomBytes } from "node:crypto";
import {
  AiConversation, AiMessage, Attachment, AuditLog, CheckIn, ConsentRecord, DeviceEvent, Emergency, EmergencyDetail,
  Family, FamilyInvitation, FamilyMember, Incident, InAppNotification, LocationAccessLog, LocationPoint,
  LocationShare, OrganizationMember, OrganizationRequest, Payment, PrivacyRequest, Refund, Session,
  PeerSupportBlock, PeerSupportProfile, PeerSupportReport, PeerSupportRequest, SupportMessage, SupportTicket, TrustedContact, User,
} from "@/server/db/models";
import { revokeAllDevices } from "@/server/auth/tokens";
import { deletePrivateAttachment } from "@/server/storage/attachments";
import { deleteImageKitPhoto } from "@/server/storage/profile-photos";

/** Reasons an account cannot be deleted yet (open safety or money obligations). */
export async function deletionBlocker(userId: string): Promise<string | null> {
  if (await Emergency.exists({ ownerId: userId, state: { $in: ["created", "active"] } })) return "The person has an active emergency. Close it before deleting the account.";
  const paymentIds = (await Payment.find({ userId }).select("_id").lean()).map((p) => p._id);
  if (paymentIds.length && (await Refund.exists({ paymentId: { $in: paymentIds }, state: { $in: ["requested", "pending"] } }))) return "A refund for this person is still open. Settle it before deleting the account.";
  return null;
}

/** Irreversibly anonymises the profile and credentials and signs the person out everywhere. */
export async function anonymizeUser(userId: string) {
  const user = await User.findById(userId).select("+avatarFileId").lean() as { avatarFileId?: string } | null;
  if (user?.avatarFileId) await deleteImageKitPhoto(user.avatarFileId);
  const tickets = await SupportTicket.find({ requesterId: userId }).select("_id").lean();
  const ticketIds = tickets.map((ticket) => ticket._id);
  const conversations = await AiConversation.find({ ownerId: userId }).select("_id").lean();
  const conversationIds = conversations.map((conversation) => conversation._id);
  const incidents = await Incident.find({ reporterId: userId }).select("_id").lean();
  const incidentIds = incidents.map((incident) => incident._id);
  const incidentAttachments = await Attachment.find({ resourceType: "incident", resourceId: { $in: incidentIds } })
    .select("+pathname").lean() as Array<{ _id: unknown; pathname: string }>;
  for (const attachment of incidentAttachments) {
    await deletePrivateAttachment(attachment.pathname);
    await Attachment.deleteOne({ _id: attachment._id });
  }

  const ownedFamilies = await Family.find({ ownerId: userId, status: "active" }).select("_id").lean();
  for (const family of ownedFamilies) {
    const successor = await FamilyMember.findOne({ familyId: family._id, userId: { $ne: userId }, state: "active" }).sort({ joinedAt: 1 }).select("userId").lean();
    if (successor) {
      await FamilyMember.updateOne({ familyId: family._id, userId: successor.userId, state: "active" }, { $set: { role: "owner" } });
      await Family.updateOne({ _id: family._id, ownerId: userId }, { $set: { ownerId: successor.userId } });
    } else {
      await Family.updateOne({ _id: family._id, ownerId: userId }, { $set: { status: "closed" } });
    }
  }

  await Promise.all([
    TrustedContact.deleteMany({ $or: [{ ownerId: userId }, { contactUserId: userId }] }),
    PeerSupportProfile.deleteOne({ userId }),
    PeerSupportRequest.deleteMany({ $or: [{ requesterId: userId }, { supporterId: userId }] }),
    PeerSupportBlock.deleteMany({ $or: [{ blockerId: userId }, { blockedId: userId }] }),
    PeerSupportReport.updateMany(
      { $or: [{ reporterId: userId }, { reportedId: userId }] },
      {
        $set: { details: "Report identity and details removed after account deletion." },
        $unset: { reporterId: "", reportedId: "", requestId: "" },
      },
    ),
    FamilyMember.deleteMany({ userId }),
    FamilyInvitation.deleteMany({ invitedBy: userId }),
    FamilyInvitation.updateMany({ inviteeId: userId, state: "pending" }, { $set: { state: "revoked" }, $unset: { inviteeId: "" } }),
    LocationShare.updateMany({ ownerId: userId, state: { $in: ["active", "paused"] } }, { $set: { state: "stopped", revokedAt: new Date() } }),
    LocationShare.updateMany({ recipientIds: userId }, { $pull: { recipientIds: userId } }),
    LocationPoint.deleteMany({ ownerId: userId }),
    LocationAccessLog.updateMany({ $or: [{ ownerId: userId }, { readerId: userId }] }, { $unset: { ownerId: "", readerId: "" } }),
    EmergencyDetail.deleteOne({ userId }),
    Emergency.updateMany({ ownerId: userId }, { $unset: { note: "", locationSnapshot: "", cancellationReason: "", publicShareTokenHash: "", publicShareAdditionalTokens: "", publicShareExpiresAt: "" }, $set: { publicShareRevokedAt: new Date() } }),
    OrganizationRequest.updateMany({ requesterId: userId }, { $set: { dataScope: [] }, $unset: { note: "", locationSnapshot: "" } }),
    OrganizationMember.updateMany({ userId }, { $set: { status: "removed", availability: "offline" }, $unset: { lastLocation: "" } }),
    Incident.updateMany({ reporterId: userId }, { $set: { reporterId: null, description: "Report details removed after account deletion.", additionalInfo: [], attachmentIds: [], contentPurgedAt: new Date() }, $unset: { resolutionReason: "" } }),
    SupportMessage.deleteMany({ ticketId: { $in: ticketIds } }),
    SupportTicket.updateMany({ requesterId: userId }, { $set: { requesterId: null, subject: "Deleted account support request", status: "closed", closedAt: new Date(), contentPurgedAt: new Date() } }),
    CheckIn.deleteMany({ ownerId: userId }),
    DeviceEvent.deleteMany({ userId }),
    InAppNotification.deleteMany({ userId }),
    AiMessage.deleteMany({ conversationId: { $in: conversationIds } }),
    AiConversation.deleteMany({ ownerId: userId }),
    ConsentRecord.updateMany({ userId }, { $unset: { userId: "" } }),
    PrivacyRequest.updateMany({ userId, type: "export", state: { $in: ["ready", "requested"] } }, { $set: { state: "cancelled" } }),
    AuditLog.create({ actorId: userId, actorType: "user", action: "privacy.account_anonymized", resourceType: "user", resourceId: userId }),
  ]);

  await User.updateOne(
    { _id: userId },
    { $set: { status: "deleted", displayName: "Deleted user", phone: `deleted:${userId}`, passwordHash: randomBytes(32).toString("hex"), vipActive: false }, $unset: { email: "", avatarFileId: "", avatarUrl: "", avatarContentType: "", avatarUpdatedAt: "" } },
  );
  await revokeAllDevices(userId);
  await Session.updateMany({ accountId: userId, accountType: "user", revokedAt: null }, { $set: { revokedAt: new Date() } });
}
