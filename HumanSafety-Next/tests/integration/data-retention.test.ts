import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import mongoose, { Types } from "mongoose";
import {
  Attachment, ContactSubmission, Incident, JobRun, NotificationDelivery, NotificationOutbox,
  OrganizationApplication, SupportMessage, SupportTicket,
} from "@/server/db/models";
import { GET } from "@/app/api/v1/jobs/purge-expired-data/route";
import { deletePrivateAttachment } from "@/server/storage/attachments";

vi.mock("@/server/db/mongoose", () => ({ connectDb: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/server/jobs", () => ({
  runJob: (_name: string, _request: unknown, work: () => Promise<Response>) => work(),
}));
vi.mock("@/server/storage/attachments", () => ({ deletePrivateAttachment: vi.fn().mockResolvedValue(undefined) }));

const uri = process.env.MONGODB_TEST_URI;
const dbName = process.env.MONGODB_TEST_DB_NAME ?? "";
if (uri && !/(^|[-_])test$/i.test(dbName)) {
  throw new Error("MONGODB_TEST_DB_NAME must end in 'test' or '_test' before integration tests can connect.");
}
const database = uri ? describe : describe.skip;

database("MongoDB personal-data retention integration", () => {
  const incidentId = new Types.ObjectId();
  const incidentAttachmentId = new Types.ObjectId();
  const finalApplicationId = new Types.ObjectId();
  const finalApplicationAttachmentId = new Types.ObjectId();
  const undecidedApplicationId = new Types.ObjectId();
  const undecidedApplicationAttachmentId = new Types.ObjectId();
  const ticketId = new Types.ObjectId();
  const contactId = new Types.ObjectId();
  const outboxId = new Types.ObjectId();
  const deliveryId = new Types.ObjectId();
  const runKey = `retention-test:${new Types.ObjectId().toHexString()}`;
  const storedRunKey = `purge-expired-data:${runKey}`;

  beforeAll(async () => {
    await mongoose.connect(uri!, { dbName, autoIndex: true, serverSelectionTimeoutMS: 10_000 });
    await Promise.all([
      Incident.createIndexes(),
      Attachment.createIndexes(),
      OrganizationApplication.createIndexes(),
      SupportTicket.createIndexes(),
      ContactSubmission.createIndexes(),
      NotificationOutbox.createIndexes(),
      NotificationDelivery.createIndexes(),
      JobRun.createIndexes(),
    ]);
  });

  afterEach(async () => {
    await Promise.all([
      Incident.deleteMany({ _id: incidentId }),
      Attachment.deleteMany({ _id: { $in: [incidentAttachmentId, finalApplicationAttachmentId, undecidedApplicationAttachmentId] } }),
      OrganizationApplication.deleteMany({ _id: { $in: [finalApplicationId, undecidedApplicationId] } }),
      SupportTicket.deleteMany({ _id: ticketId }),
      SupportMessage.deleteMany({ ticketId }),
      ContactSubmission.deleteMany({ _id: contactId }),
      NotificationOutbox.deleteMany({ _id: outboxId }),
      NotificationDelivery.deleteMany({ _id: deliveryId }),
      JobRun.deleteMany({ runKey: storedRunKey }),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  it("scrubs expired reports and applications and removes expired contact, ticket, and outbox data", async () => {
    const now = new Date();
    const olderThan90Days = new Date(now.getTime() - 91 * 24 * 60 * 60 * 1000);
    const olderThan180Days = new Date(now.getTime() - 181 * 24 * 60 * 60 * 1000);
    const reporterId = new Types.ObjectId();
    const requesterId = new Types.ObjectId();

    await Incident.create({
      _id: incidentId,
      reporterId,
      category: "other",
      description: "Reporter name and sensitive details",
      status: "resolved",
      resolutionReason: "Reporter-specific review note",
      resolvedAt: olderThan90Days,
      additionalInfo: [{ text: "More personal details" }],
      attachmentIds: [incidentAttachmentId],
    });
    await Attachment.create({
      _id: incidentAttachmentId,
      resourceType: "incident",
      resourceId: incidentId,
      pathname: "incidents/retention-test/file.pdf",
      filename: "file.pdf",
      contentType: "application/pdf",
      size: 1024,
      digest: "a".repeat(64),
      scanStatus: "clean",
    });
    await OrganizationApplication.create({
      _id: finalApplicationId,
      organizationName: "Sensitive business name",
      category: "hospital",
      contactName: "Contact Person",
      contactEmail: "contact@example.com",
      contactPhone: "+10000000000",
      address: "Sensitive address",
      services: ["Sensitive service detail"],
      declaration: true,
      state: "approved",
      decidedAt: olderThan90Days,
      statusTokenHash: "final-status-token",
      documentIds: [finalApplicationAttachmentId],
    });
    await OrganizationApplication.create({
      _id: undecidedApplicationId,
      organizationName: "Pending business name",
      category: "hospital",
      contactName: "Pending Person",
      contactEmail: "pending@example.com",
      contactPhone: "+10000000001",
      address: "Pending address",
      services: ["Pending service detail"],
      declaration: true,
      state: "pending",
      statusTokenHash: "pending-status-token",
      documentIds: [undecidedApplicationAttachmentId],
    });
    await OrganizationApplication.collection.updateOne({ _id: undecidedApplicationId }, { $set: { updatedAt: olderThan180Days } });
    await Attachment.create([
      {
        _id: finalApplicationAttachmentId,
        resourceType: "organization-application",
        resourceId: finalApplicationId,
        pathname: "organization-application/final/file.pdf",
        filename: "file.pdf",
        contentType: "application/pdf",
        size: 1024,
        digest: "c".repeat(64),
        scanStatus: "clean",
      },
      {
        _id: undecidedApplicationAttachmentId,
        resourceType: "organization-application",
        resourceId: undecidedApplicationId,
        pathname: "organization-application/undecided/file.pdf",
        filename: "file.pdf",
        contentType: "application/pdf",
        size: 1024,
        digest: "d".repeat(64),
        scanStatus: "clean",
      },
    ]);

    await SupportTicket.create({
      _id: ticketId,
      requesterId,
      category: "account",
      subject: "Sensitive ticket subject",
      status: "closed",
      closedAt: olderThan90Days,
    });
    await SupportMessage.create({
      ticketId,
      authorType: "user",
      authorId: requesterId,
      visibility: "public",
      body: "Sensitive support conversation",
    });
    await ContactSubmission.create({
      _id: contactId,
      name: "Contact Person",
      emailOrPhone: "contact@example.com",
      subject: "Sensitive contact subject",
      message: "Sensitive contact message",
      consent: true,
    });
    await ContactSubmission.collection.updateOne({ _id: contactId }, { $set: { createdAt: olderThan90Days } });

    await NotificationOutbox.create({
      _id: outboxId,
      idempotencyKey: `retention:${outboxId}`,
      channel: "email",
      recipientHash: "b".repeat(64),
      recipientEncrypted: "encrypted-recipient",
      messageEncrypted: "encrypted-message",
      templateKey: "retention-test",
      state: "sent",
    });
    await NotificationOutbox.collection.updateOne({ _id: outboxId }, { $set: { createdAt: olderThan90Days } });
    await NotificationDelivery.create({
      _id: deliveryId,
      outboxId,
      provider: "test",
      state: "sent",
    });

    const request = new NextRequest("http://localhost/api/v1/jobs/purge-expired-data", {
      headers: { "x-job-run-key": runKey },
    });
    const response = await GET(request);

    expect(response.status).toBe(200);
    const incident = await Incident.findById(incidentId).lean();
    expect(incident?.reporterId).toBeNull();
    expect(incident?.description).toContain("removed");
    expect(incident?.additionalInfo).toHaveLength(0);
    expect(incident?.attachmentIds).toHaveLength(0);
    expect(await Attachment.exists({ _id: incidentAttachmentId })).toBeNull();
    expect(deletePrivateAttachment).toHaveBeenCalledWith("incidents/retention-test/file.pdf");

    const finalApplication = await OrganizationApplication.findById(finalApplicationId).select("+statusTokenHash").lean();
    expect(finalApplication?.contactName).toBe("Removed");
    expect(finalApplication?.address).toContain("removed");
    expect(finalApplication?.statusTokenHash).toBeUndefined();
    expect(finalApplication?.documentIds).toHaveLength(0);
    const undecidedApplication = await OrganizationApplication.findById(undecidedApplicationId).select("+statusTokenHash").lean();
    expect(undecidedApplication?.state).toBe("rejected");
    expect(undecidedApplication?.personalDataPurgedAt).toBeInstanceOf(Date);
    expect(undecidedApplication?.statusTokenHash).toBeUndefined();
    expect(undecidedApplication?.documentIds).toHaveLength(0);
    expect(await Attachment.exists({ _id: finalApplicationAttachmentId })).toBeNull();
    expect(await Attachment.exists({ _id: undecidedApplicationAttachmentId })).toBeNull();

    const ticket = await SupportTicket.findById(ticketId).lean();
    expect(ticket?.requesterId).toBeNull();
    expect(ticket?.contentPurgedAt).toBeInstanceOf(Date);
    expect(ticket?.subject).toContain("removed");
    expect(await SupportMessage.exists({ ticketId })).toBeNull();
    expect(await ContactSubmission.exists({ _id: contactId })).toBeNull();
    expect(await NotificationOutbox.exists({ _id: outboxId })).toBeNull();
    expect(await NotificationDelivery.exists({ _id: deliveryId })).toBeNull();
  });
});
