import React from "react";
import { screen } from "@testing-library/react-native";
import { renderScreen } from "./harness";

const mockApi = { privacy: { consents: jest.fn(), record: jest.fn() }, contacts: { list: jest.fn() }, location: { create: jest.fn() } };
jest.mock("@/api/instance", () => ({ get api() { return mockApi; }, client: {}, configError: null }));
jest.mock("@/providers/AuthProvider", () => ({ useAuth: () => require("./harness").mockAuthState }));
jest.mock("@/providers/LocationShareProvider", () => ({ useLocationShare: () => ({ attach: jest.fn(), detach: jest.fn(), status: "off", activeShareId: null }) }));
jest.mock("expo-router", () => ({ router: { replace: jest.fn() }, useLocalSearchParams: () => ({}) }));
import StartShare from "@/app/(user)/location/start";

describe("location share: documented backend gap G-01 is surfaced, not hidden", () => {
  test("when the contacts list has no recipient user IDs the screen says so and offers no fake recipient", async () => {
    mockApi.privacy.consents.mockResolvedValue({ types: [], current: { "location-sharing": { granted: true, version: "v", at: "2026-01-01" } }, history: [] });
    mockApi.contacts.list.mockResolvedValue({ items: [{ id: "c1", name: "Ravi", relationship: "Brother", state: "active", consent: true, registeredUser: true }], nextCursor: null });
    await renderScreen(<StartShare />);
    await screen.findByText("Backend gap");
    expect(screen.getByText(/does not return their ID/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Start sharing" }).props.accessibilityState?.disabled).toBe(true);
  });
  test("consent is required before any sharing UI appears", async () => {
    mockApi.privacy.consents.mockResolvedValue({ types: [], current: {}, history: [] });
    mockApi.contacts.list.mockResolvedValue({ items: [], nextCursor: null });
    await renderScreen(<StartShare />);
    await screen.findByText("Location sharing consent");
    expect(screen.queryByText("Share with")).toBeNull();
  });
});
