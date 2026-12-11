import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  userContext: vi.fn(),
  connectDb: vi.fn(),
  findOne: vi.fn(),
  sort: vi.fn(),
  lean: vi.fn(),
  findOneAndUpdate: vi.fn(),
  deleteOne: vi.fn(),
}));

vi.mock("@/server/mobile/context", () => ({ userContext: mocks.userContext }));
vi.mock("@/server/db/mongoose", () => ({ connectDb: mocks.connectDb }));
vi.mock("@/server/db/models", () => ({
  ProtectionActivity: {
    findOne: mocks.findOne,
    findOneAndUpdate: mocks.findOneAndUpdate,
    deleteOne: mocks.deleteOne,
  },
}));

import { NextRequest } from "next/server";
import { DELETE, GET, PUT } from "@/app/api/v1/protection/activity/route";

const routeContext = { params: Promise.resolve({}) };

describe("Protection Mode activity API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.userContext.mockResolvedValue({ userId: "owner-1", deviceId: "device-1", requestId: "request-1" });
    mocks.findOne.mockReturnValue({ sort: mocks.sort });
    mocks.sort.mockReturnValue({ lean: mocks.lean });
  });

  it("only reads the authenticated owner's unexpired activity and disables caching", async () => {
    const updatedAt = new Date();
    mocks.lean.mockResolvedValue({
      mode: "walking",
      speedKmh: 4,
      location: { lat: 28.6, lng: 77.2, accuracy: 10, capturedAt: updatedAt },
      updatedAt,
      expiresAt: new Date(updatedAt.getTime() + 90_000),
    });

    const response = await GET(new NextRequest("https://example.test/api/v1/protection/activity"), routeContext);

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(mocks.findOne).toHaveBeenCalledWith({
      userId: "owner-1",
      expiresAt: { $gt: expect.any(Date) },
    });
    await expect(response.json()).resolves.toMatchObject({
      success: true,
      data: { activity: { mode: "walking", speedKmh: 4, location: { lat: 28.6, lng: 77.2 } } },
    });
  });

  it("updates only the current device and expires the record after 90 seconds", async () => {
    const before = Date.now();
    const response = await PUT(new NextRequest("https://example.test/api/v1/protection/activity", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        mode: "riding",
        speedKmh: 30,
        location: { lat: 28.6, lng: 77.2, accuracy: 12, capturedAt: new Date().toISOString() },
      }),
    }), routeContext);
    const update = mocks.findOneAndUpdate.mock.calls[0]?.[1] as { $set: { expiresAt: Date; location: { lat: number } } };

    expect(response.status).toBe(200);
    expect(mocks.findOneAndUpdate).toHaveBeenCalledWith(
      { userId: "owner-1", deviceId: "device-1" },
      expect.objectContaining({ $set: expect.objectContaining({ mode: "riding", speedKmh: 30 }) }),
      { upsert: true, new: true, runValidators: true },
    );
    expect(update.$set.expiresAt.getTime()).toBeGreaterThanOrEqual(before + 89_000);
    expect(update.$set.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + 91_000);
    expect(update.$set.location.lat).toBe(28.6);
  });

  it("refuses writes from a browser-only session and clears only the signed-in device", async () => {
    mocks.userContext.mockResolvedValueOnce({ userId: "owner-1", deviceId: null, requestId: "request-1" });
    const rejected = await PUT(new NextRequest("https://example.test/api/v1/protection/activity", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "stationary" }),
    }), routeContext);
    expect(rejected.status).toBe(409);
    expect(mocks.findOneAndUpdate).not.toHaveBeenCalled();

    const cleared = await DELETE(new NextRequest("https://example.test/api/v1/protection/activity", { method: "DELETE" }), routeContext);
    expect(cleared.status).toBe(200);
    expect(mocks.deleteOne).toHaveBeenCalledWith({ userId: "owner-1", deviceId: "device-1" });
  });
});
