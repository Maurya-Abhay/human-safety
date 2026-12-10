import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  trustedFindOne: vi.fn(),
  trustedSelect: vi.fn(),
  trustedLean: vi.fn(),
  userFindOne: vi.fn(),
  userSelect: vi.fn(),
  userLean: vi.fn(),
  auditCreate: vi.fn(),
  connectDb: vi.fn(),
  enforceRateLimit: vi.fn(),
  rateLimitKey: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/models", () => ({
  AuditLog: { create: mocks.auditCreate },
  TrustedContact: { findOne: mocks.trustedFindOne, findOneAndUpdate: vi.fn() },
  User: { findOne: mocks.userFindOne },
}));
vi.mock("@/server/db/mongoose", () => ({ connectDb: mocks.connectDb }));
vi.mock("@/server/security/request", () => ({
  enforceRateLimit: mocks.enforceRateLimit,
  rateLimitKey: mocks.rateLimitKey,
}));

import { NextRequest } from "next/server";
import { GET } from "@/app/api/v1/public/trusted-contact-invite/[token]/route";

describe("public trusted contact invitation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.enforceRateLimit.mockResolvedValue({ success: true });
    mocks.rateLimitKey.mockReturnValue("rate-limit-key");
    mocks.trustedFindOne.mockReturnValue({ select: mocks.trustedSelect });
    mocks.trustedSelect.mockReturnValue({ lean: mocks.trustedLean });
    mocks.trustedLean.mockResolvedValue({
      _id: "contact-1",
      ownerId: "owner-1",
      name: "Trusted person",
      relationship: "Friend",
      state: "invited",
      emailInviteExpiresAt: new Date("2026-12-14T00:00:00.000Z"),
    });
    mocks.userFindOne.mockReturnValue({ select: mocks.userSelect });
    mocks.userSelect.mockReturnValue({ lean: mocks.userLean });
    mocks.userLean.mockResolvedValue({ displayName: "Invite owner" });
  });

  it("returns invitation state so the page can show accept and decline actions", async () => {
    const token = "A".repeat(43);
    const response = await GET(
      new NextRequest(`https://humansafety.test/api/v1/public/trusted-contact-invite/${token}`),
      { params: Promise.resolve({ token }) },
    );

    expect(response.status).toBe(200);
    expect(mocks.trustedSelect).toHaveBeenCalledWith("ownerId name relationship state emailInviteExpiresAt");
    await expect(response.json()).resolves.toMatchObject({
      success: true,
      data: { state: "invited" },
    });
  });
});
