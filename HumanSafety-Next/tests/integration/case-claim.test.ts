import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import mongoose, { Types } from "mongoose";
import { AuditLog, CaseUpdate, OrganizationRequest } from "@/server/db/models";
import type { OrgContext } from "@/server/mobile/org";

vi.mock("@/server/notifications/notify", () => ({ notifyUser: vi.fn().mockResolvedValue(undefined) }));

const uri = process.env.MONGODB_TEST_URI;
const dbName = process.env.MONGODB_TEST_DB_NAME ?? "";
if (uri && !/(^|[-_])test$/i.test(dbName)) {
  throw new Error("MONGODB_TEST_DB_NAME must end in 'test' or '_test' before integration tests can connect.");
}
const database = uri ? describe : describe.skip;

database("MongoDB case-claim integration", () => {
  const caseId = new Types.ObjectId();
  const requesterId = new Types.ObjectId();
  const organizationId = new Types.ObjectId();
  const memberAId = new Types.ObjectId();
  const memberBId = new Types.ObjectId();

  beforeAll(async () => {
    await mongoose.connect(uri!, { dbName, autoIndex: true, serverSelectionTimeoutMS: 10_000 });
    await Promise.all([OrganizationRequest.createIndexes(), CaseUpdate.createIndexes(), AuditLog.createIndexes()]);
  });

  afterEach(async () => {
    await Promise.all([
      OrganizationRequest.deleteMany({ _id: caseId }),
      CaseUpdate.deleteMany({ caseId }),
      AuditLog.deleteMany({ resourceId: String(caseId) }),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  it("allows exactly one operator to claim a case under concurrent accept actions", async () => {
    await OrganizationRequest.create({
      _id: caseId,
      requesterId,
      organizationId,
      idempotencyKey: new Types.ObjectId().toHexString(),
      state: "submitted",
    });

    const makeContext = (memberId: Types.ObjectId): OrgContext => ({
      userId: new Types.ObjectId().toHexString(),
      user: { _id: requesterId, displayName: "Integration requester", phone: "+10000000000" },
      sessionId: new Types.ObjectId().toHexString(),
      deviceId: null,
      requestId: new Types.ObjectId().toHexString(),
      member: { _id: memberId, role: "operator" },
      org: { _id: organizationId, orgType: "hospital" },
    });
    const { applyCaseAction } = await import("@/server/mobile/cases");
    const results = await Promise.allSettled([
      applyCaseAction(makeContext(memberAId), String(caseId), "accept", {}),
      applyCaseAction(makeContext(memberBId), String(caseId), "accept", {}),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);
    const saved = await OrganizationRequest.findById(caseId).lean();
    expect(saved?.state).toBe("accepted");
    expect([String(memberAId), String(memberBId)]).toContain(String(saved?.assignedMemberId));
  });
});
