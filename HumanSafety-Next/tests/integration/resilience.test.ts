import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import mongoose, { Types } from "mongoose";
import { JobLock, PeerSupportRequest, RateLimitBucket, Refund, User } from "@/server/db/models";
import { ensureIndexes } from "@/server/db/ensure-indexes";
import { mongoRateLimit } from "@/server/security/request";

// The code under test calls connectDb(); the suite owns the connection to the throwaway database.
vi.mock("@/server/db/mongoose", () => ({ connectDb: async () => (await import("mongoose")).default }));

const uri = process.env.MONGODB_TEST_URI;
const dbName = process.env.MONGODB_TEST_DB_NAME ?? "";
if (uri && !/(^|[-_])test$/i.test(dbName)) throw new Error("MONGODB_TEST_DB_NAME must end in 'test' or '_test'.");
const database = uri ? describe : describe.skip;

database("production resilience against a real MongoDB", () => {
  beforeAll(async () => {
    await mongoose.connect(uri!, { dbName, autoIndex: false, serverSelectionTimeoutMS: 10_000 });
    await mongoose.connection.dropDatabase();
  });
  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  describe("automatic index creation", () => {
    it("builds every index on a database nobody ran `npm run migrate` against, then skips when unchanged", async () => {
      const first = await ensureIndexes({ force: true });
      expect(first).toMatchObject({ status: "ok", failed: [], ran: true });
      const second = await ensureIndexes();
      expect(second).toMatchObject({ status: "ok", ran: false });
    });

    it("enforces the uniqueness guarantees the application relies on", async () => {
      await User.create({ phone: "+910000000001", displayName: "A", passwordHash: "x" });
      await expect(User.create({ phone: "+910000000001", displayName: "B", passwordHash: "x" })).rejects.toMatchObject({ code: 11000 });

      // One job lock per name: this is what stops a scheduled job from running twice at once.
      await JobLock.create({ name: "unit-test-job" });
      await expect(JobLock.create({ name: "unit-test-job" })).rejects.toMatchObject({ code: 11000 });

      // These two partial unique indexes were never created before (name clash with the field-level index).
      const requester = new Types.ObjectId();
      await PeerSupportRequest.create({ requesterId: requester, supporterId: new Types.ObjectId(), topic: "emotional-support", requesterActive: true, expiresAt: new Date(Date.now() + 1e6) });
      await expect(PeerSupportRequest.create({ requesterId: requester, supporterId: new Types.ObjectId(), topic: "emotional-support", requesterActive: true, expiresAt: new Date(Date.now() + 1e6) })).rejects.toMatchObject({ code: 11000 });
      await PeerSupportRequest.create({ requesterId: requester, supporterId: new Types.ObjectId(), topic: "emotional-support", requesterActive: false, expiresAt: new Date(Date.now() + 1e6) });

      const paymentId = new Types.ObjectId();
      await Refund.create({ paymentId, amountPaise: 100, state: "requested" });
      await expect(Refund.create({ paymentId, amountPaise: 100, state: "pending" })).rejects.toMatchObject({ code: 11000 });
      await Refund.create({ paymentId, amountPaise: 100, state: "processed" });
    });
  });

  describe("MongoDB rate-limit fallback (no Upstash)", () => {
    it("allows exactly `limit` requests per window and then refuses", async () => {
      const results: boolean[] = [];
      for (let i = 0; i < 5; i += 1) results.push(await mongoRateLimit("test:serial", 3, 60));
      expect(results).toEqual([true, true, true, false, false]);
    });

    it("is atomic under concurrency (no request slips past the limit)", async () => {
      const results = await Promise.all(Array.from({ length: 40 }, () => mongoRateLimit("test:burst", 7, 60)));
      expect(results.filter(Boolean)).toHaveLength(7);
    });

    it("keeps identifiers independent and opens a fresh window later", async () => {
      const t0 = 1_800_000_000_000;
      expect(await mongoRateLimit("test:a", 1, 60, t0)).toBe(true);
      expect(await mongoRateLimit("test:a", 1, 60, t0 + 1_000)).toBe(false);
      expect(await mongoRateLimit("test:b", 1, 60, t0 + 1_000)).toBe(true);
      expect(await mongoRateLimit("test:a", 1, 60, t0 + 61_000)).toBe(true);
    });

    it("expires its counters with a TTL index", async () => {
      const ttl = (await RateLimitBucket.collection.indexes()).find((index) => index.key?.expiresAt === 1);
      expect(ttl?.expireAfterSeconds).toBe(0);
    });
  });
});
