/**
 * Seeds a throwaway database for the authorization (IDOR) sweep: users `alice` (the victim) and `bob` (the attacker),
 * plus one record of every user-owned resource type owned by alice. Writes the ids to the file given as argv[2].
 * NEVER point this at a real database: it refuses unless the database name ends in `_test`.
 *
 *   MONGODB_URI=... MONGODB_DB_NAME=hs_idor_test npx tsx scripts/security/seed-idor.ts /tmp/idor-seed.json
 */
import { writeFileSync } from "node:fs";
import mongoose, { Types } from "mongoose";
import * as models from "../../src/server/db/models";
import { hashPassword } from "../../src/server/auth/password";

const dbName = process.env.MONGODB_DB_NAME ?? "";
if (!process.env.MONGODB_URI || !/(^|[-_])test$/i.test(dbName)) throw new Error("Refusing to seed: MONGODB_DB_NAME must end in '_test'.");

type AnyModel = mongoose.Model<Record<string, unknown>>;
type PathInfo = { isRequired?: boolean; defaultValue?: unknown; instance: string; enumValues?: string[]; options?: { min?: number } };
const M = models as unknown as Record<string, AnyModel>;
let counter = 0;

/** Builds a schema-valid document by filling every required path without a default. */
function fabricate(model: AnyModel, overrides: Record<string, unknown> = {}) {
  const doc: Record<string, unknown> = {};
  model.schema.eachPath((path, schemaType) => {
    const type = schemaType as unknown as PathInfo;
    if (["_id", "__v", "createdAt", "updatedAt"].includes(path) || overrides[path] !== undefined) return;
    if (!type.isRequired || type.defaultValue !== undefined) return;
    counter += 1;
    switch (type.instance) {
      case "ObjectId": case "ObjectID": doc[path] = new Types.ObjectId(); break;
      case "String": doc[path] = type.enumValues?.length ? type.enumValues[0] : `${path}-${counter}-seed`; break;
      case "Number": doc[path] = type.options?.min ?? 1; break;
      case "Date": doc[path] = new Date(Date.now() + 3_600_000); break;
      case "Boolean": doc[path] = true; break;
      default: break;
    }
  });
  return { ...doc, ...overrides };
}
const make = async (name: string, overrides: Record<string, unknown> = {}) => {
  try { return String((await M[name].create(fabricate(M[name], overrides)))._id); }
  catch (error) { throw new Error(`Could not seed ${name}: ${(error as Error).message}`); }
};

async function main() {
  await mongoose.connect(process.env.MONGODB_URI!, { dbName });
  await mongoose.connection.dropDatabase();
  const passwordHash = await hashPassword("Correct-horse-battery-9");
  const user = async (phone: string, displayName: string) => String((await M.User.create({ phone, displayName, passwordHash })) ._id);
  const alice = await user("+919000000001", "Alice Victim");
  const bob = await user("+919000000002", "Bob Attacker");
  const carol = await user("+919000000003", "Carol Other");
  const A = new Types.ObjectId(alice);

  const device = await make("Device", { userId: A });
  const family = await make("Family", { ownerId: A, name: "Alice Family" });
  await make("FamilyMember", { familyId: family, userId: A, role: "owner" });
  const carolMember = await make("FamilyMember", { familyId: family, userId: carol, role: "member" });
  const emergency = await make("Emergency", { ownerId: A, category: "medical" });
  const organization = await make("Organization", { status: "verified" });
  const orgMember = await make("OrganizationMember", { organizationId: organization, userId: A, role: "admin", status: "active" });
  const out = {
    alice, bob, carol, device, family, carolMember, emergency, organization, orgMember,
    emergencyRecipient: await make("EmergencyRecipient", { emergencyId: emergency, recipientType: "external", channel: "sms" }),
    incident: await make("Incident", { reporterId: A }),
    ticket: await make("SupportTicket", { requesterId: A }),
    familyInvitation: await make("FamilyInvitation", { familyId: family, invitedBy: A }),
    inviteLink: await make("FamilyInviteLink", { familyId: family, createdBy: A }),
    journey: await make("FamilyJourney", { familyId: family, ownerId: A }),
    locationShare: await make("LocationShare", { ownerId: A }),
    checkIn: await make("CheckIn", { ownerId: A }),
    notification: await make("InAppNotification", { userId: A }),
    trustedContact: await make("TrustedContact", { ownerId: A }),
    privacyRequest: await make("PrivacyRequest", { userId: A, type: "export" }),
    aiConversation: await make("AiConversation", { ownerId: A }),
    deviceEvent: await make("DeviceEvent", { userId: A, deviceId: device }),
    orgRequest: await make("OrganizationRequest", { requesterId: A, organizationId: organization }),
    peerRequest: await make("PeerSupportRequest", { requesterId: new Types.ObjectId(carol), supporterId: A, status: "pending" }),
  };
  writeFileSync(process.argv[2] ?? "/tmp/idor-seed.json", JSON.stringify(out, null, 2));
  console.log("seeded", Object.keys(out).length, "ids");
  await mongoose.disconnect();
}
main().catch((error) => { console.error(error.message); process.exit(1); });
