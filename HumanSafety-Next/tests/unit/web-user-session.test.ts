import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authenticateUser: vi.fn(),
  createSession: vi.fn(),
  validateOrigin: vi.fn(),
}));

vi.mock("@/server/auth/user-login", () => ({ authenticateUser: mocks.authenticateUser }));
vi.mock("@/server/auth/session", () => ({ createSession: mocks.createSession, USER_COOKIE: "hs_session" }));
vi.mock("@/server/security/request", () => ({ validateOrigin: mocks.validateOrigin }));

import { NextRequest } from "next/server";
import { POST } from "@/app/api/v1/auth/web-session/route";

describe("private website user session", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.validateOrigin.mockReturnValue(true);
    mocks.authenticateUser.mockResolvedValue({ _id: "user-1", displayName: "Asha", phone: "+919876543210" });
    mocks.createSession.mockResolvedValue("opaque-token");
  });

  it("uses shared credential authentication and creates an HttpOnly user session", async () => {
    const request = new NextRequest("https://example.test/api/v1/auth/web-session", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://example.test" },
      body: JSON.stringify({ phone: "+919876543210", password: "valid-password" }),
    });

    const response = await POST(request, { params: Promise.resolve({}) });

    expect(response.status).toBe(200);
    expect(mocks.authenticateUser).toHaveBeenCalledWith(request, { phone: "+919876543210", password: "valid-password" });
    expect(mocks.createSession).toHaveBeenCalledWith("user-1", "user", "hs_session");
    const payload = await response.json();
    expect(payload.data.user).toEqual({ id: "user-1", displayName: "Asha", phone: "+919876543210" });
    expect(JSON.stringify(payload)).not.toContain("opaque-token");
  });

  it("rejects a foreign origin before authenticating credentials", async () => {
    mocks.validateOrigin.mockReturnValue(false);
    const response = await POST(new NextRequest("https://example.test/api/v1/auth/web-session", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://attacker.test" },
      body: JSON.stringify({ phone: "+919876543210", password: "valid-password" }),
    }), { params: Promise.resolve({}) });

    expect(response.status).toBe(403);
    expect(mocks.authenticateUser).not.toHaveBeenCalled();
    expect(mocks.createSession).not.toHaveBeenCalled();
  });
});
