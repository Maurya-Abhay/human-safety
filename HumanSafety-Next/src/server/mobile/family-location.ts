import "server-only";
import { CheckIn, FamilyJourney, FamilyLocationShare, FamilySafePlace } from "@/server/db/models";
export { approximateFamilyCoordinates, isFamilyLocationTimestampValid } from "@/server/mobile/family-location-geometry";

export async function revokeFamilyLocationAccess(familyId: string, userId: string) {
  const now = new Date();
  await FamilyLocationShare.updateMany(
    { familyId, ownerId: userId, state: { $in: ["active", "paused"] } },
    { $set: { state: "stopped", revokedAt: now }, $unset: { latestPoint: "" } },
  );
  await FamilyLocationShare.updateMany(
    { familyId, recipientIds: userId, state: { $in: ["active", "paused"] } },
    { $pull: { recipientIds: userId } },
  );
  await FamilyLocationShare.updateMany(
    { familyId, recipientIds: { $size: 0 }, state: { $in: ["active", "paused"] } },
    { $set: { state: "stopped", revokedAt: now }, $unset: { latestPoint: "" } },
  );
  await CheckIn.updateMany(
    { familyId, familyRecipientIds: userId },
    { $pull: { familyRecipientIds: userId } },
  );
  await FamilySafePlace.updateMany(
    { familyId, ownerId: userId, state: "active" },
    { $set: { state: "removed" }, $unset: { lat: "", lng: "", radiusMeters: "", name: "", category: "", recipientIds: "" } },
  );
  await FamilySafePlace.updateMany(
    { familyId, recipientIds: userId, state: "active" },
    { $pull: { recipientIds: userId } },
  );
  const placesWithoutRecipients = await FamilySafePlace.find({
    familyId,
    state: "active",
    recipientIds: { $size: 0 },
  }).select("_id").limit(100).lean() as { _id: unknown }[];
  if (placesWithoutRecipients.length) {
    await FamilySafePlace.updateMany(
      { _id: { $in: placesWithoutRecipients.map((place) => place._id) }, state: "active" },
      { $set: { state: "removed" }, $unset: { lat: "", lng: "", radiusMeters: "", name: "", category: "", recipientIds: "" } },
    );
    await FamilyJourney.updateMany(
      { familyId, ownerId: userId, state: "active" },
      { $set: { state: "cancelled", completedAt: now }, $unset: { latestPoint: "" } },
    );
    await FamilyJourney.updateMany(
      { familyId, recipientIds: userId, state: "active" },
      { $pull: { recipientIds: userId } },
    );
    const journeysWithoutRecipients = await FamilyJourney.find({
      familyId,
      state: "active",
      recipientIds: { $size: 0 },
    }).select("_id").limit(100).lean() as { _id: unknown }[];
    if (journeysWithoutRecipients.length) {
      await FamilyJourney.updateMany(
        { _id: { $in: journeysWithoutRecipients.map((journey) => journey._id) }, state: "active" },
        { $set: { state: "cancelled", completedAt: now }, $unset: { latestPoint: "" } },
      );
    }
  }
}
