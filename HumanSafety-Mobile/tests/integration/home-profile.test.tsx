import React from "react";
import { screen, waitFor } from "@testing-library/react-native";
import { ApiError } from "@/api/errors";
import { api, client } from "@/api/instance";
import type { Profile } from "@/api/contracts";
import { renderScreen } from "./harness";

jest.mock("@/api/instance", () => ({
  api: {
    profile: { get: jest.fn() },
    notifications: { unread: jest.fn() },
    emergencies: { incoming: jest.fn(), get: jest.fn(), list: jest.fn() },
    checkIns: { list: jest.fn() },
    contacts: { list: jest.fn() },
    location: { list: jest.fn() },
    organizations: { nearby: jest.fn() },
  },
  client: { authorizationHeaders: jest.fn() },
}));
jest.mock("@/providers/AuthProvider", () => ({ useAuth: () => require("./harness").mockAuthState }));
jest.mock("@/providers/LocationShareProvider", () => ({
  useLocationShare: () => ({ activeShareId: null }),
}));
const mockSafety = { pendingSos: 0, prefs: null, protection: "off" as "off" | "on", activity: null as null | { latitude: number; longitude: number; speedKmh: number | null; mode: "unknown" | "stationary" | "walking" | "riding" } };
jest.mock("@/safety/SafetyProvider", () => ({
  useSafety: () => mockSafety,
}));
jest.mock("@/config/env", () => ({ env: { apiOrigin: "https://api.test", emergencyNumber: "911" } }));

import Home from "@/app/(user)/(tabs)/home";

jest.setTimeout(15000);

const profile: Profile = {
  id: "u1",
  displayName: "Asha Devi",
  phone: "+919876543210",
  email: null,
  emailVerified: false,
  vipActive: false,
  createdAt: null,
  avatarUrl: "/api/v1/profile/avatar?v=1",
};

beforeEach(() => {
  jest.clearAllMocks();
  mockSafety.protection = "off";
  mockSafety.activity = null;
  jest.mocked(api.profile.get).mockResolvedValue(profile);
  jest.mocked(api.notifications.unread).mockResolvedValue({ unread: 0 });
  jest.mocked(api.emergencies.incoming).mockResolvedValue({ items: [], notice: "" });
  jest.mocked(api.emergencies.get).mockRejectedValue(new ApiError({
    kind: "notFound",
    status: 404,
    code: "NOT_FOUND",
    message: "Not found",
  }));
  jest.mocked(api.emergencies.list).mockResolvedValue({ items: [], nextCursor: null });
  jest.mocked(api.checkIns.list).mockResolvedValue({ items: [], nextCursor: null });
  jest.mocked(api.contacts.list).mockResolvedValue({ items: [], nextCursor: null });
  jest.mocked(api.location.list).mockResolvedValue({ items: [], nextCursor: null });
  jest.mocked(client.authorizationHeaders).mockResolvedValue({ Authorization: "Bearer test-token" });
});

test("shows the latest profile name and uploaded photo in the Home header", async () => {
  const rendered = await renderScreen(<Home />);

  expect(await screen.findByText("Asha Devi")).toBeTruthy();
  await waitFor(() => {
    expect(
      rendered.getAllByLabelText("Profile").some(
        (element) => element.props.source?.uri === "https://api.test/api/v1/profile/avatar?v=1"
      )
    ).toBe(true);
  });
  expect(api.profile.get).toHaveBeenCalled();
});

test("shows live location and estimated movement only while Protection Mode is on", async () => {
  mockSafety.protection = "on";
  mockSafety.activity = { latitude: 28.6139, longitude: 77.209, speedKmh: 12, mode: "walking" };

  const { queryByText } = await renderScreen(<Home />);

  expect(queryByText("Estimated walking")).toBeTruthy();
  expect(queryByText("28.61390, 77.20900")).toBeTruthy();
  expect(queryByText("12 km/h")).toBeTruthy();

  mockSafety.protection = "off";
  const withoutProtection = await renderScreen(<Home />);
  expect(withoutProtection.queryByText("Estimated walking")).toBeNull();
  expect(withoutProtection.queryByText("28.61390, 77.20900")).toBeNull();
});
