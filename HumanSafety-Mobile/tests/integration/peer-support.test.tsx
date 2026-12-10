import React from "react";
import { screen } from "@testing-library/react-native";
import { renderScreen } from "./harness";

const mockApi = {
  privacy: { consents: jest.fn(), record: jest.fn() },
  peerSupport: {
    availability: jest.fn(),
    requests: jest.fn(),
    blocks: jest.fn(),
    matches: jest.fn(),
    setAvailability: jest.fn(),
    request: jest.fn(),
    accept: jest.fn(),
    decline: jest.fn(),
    close: jest.fn(),
    block: jest.fn(),
    unblock: jest.fn(),
    report: jest.fn(),
  },
};

jest.mock("@/api/instance", () => ({ get api() { return mockApi; }, client: {}, configError: null }));
jest.mock("@/providers/AuthProvider", () => ({ useAuth: () => require("./harness").mockAuthState }));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));

import PeerSupport from "@/app/(user)/safety/peer-support";

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.privacy.consents.mockResolvedValue({
    types: ["peer-support", "peer-support-location"],
    current: { "peer-support": { granted: true }, "peer-support-location": { granted: true } },
    history: [],
  });
  mockApi.peerSupport.availability.mockResolvedValue({
    available: false,
    adultAttested: true,
    topics: [],
    availableUntil: null,
    consents: { peerSupport: true, approximateLocation: true },
    notice: "Adults only.",
  });
  mockApi.peerSupport.requests.mockResolvedValue({ items: [] });
  mockApi.peerSupport.blocks.mockResolvedValue({ items: [] });
});

describe("peer-support mobile", () => {
  test("does not display a phone number for a pending request", async () => {
    mockApi.peerSupport.requests.mockResolvedValue({
      items: [{
        id: "request-1",
        direction: "outgoing",
        peerId: "peer-1",
        peerName: "Tara",
        peerPhone: null,
        topic: "emotional-support",
        status: "pending",
        createdAt: "2026-01-01T00:00:00.000Z",
        expiresAt: "2026-01-01T00:30:00.000Z",
      }],
    });

    await renderScreen(<PeerSupport />);
    expect(await screen.findByText(/Tara · Emotional support/)).toBeTruthy();
    expect(screen.queryByText(/\+919876543210/)).toBeNull();
  });

  test("shows the phone only when the accepted-connection API returns it", async () => {
    mockApi.peerSupport.requests.mockResolvedValue({
      items: [{
        id: "request-2",
        direction: "outgoing",
        peerId: "peer-2",
        peerName: "Mira",
        peerPhone: "+919876543210",
        topic: "safety-planning",
        status: "accepted",
        createdAt: "2026-01-01T00:00:00.000Z",
        expiresAt: "2026-01-01T02:00:00.000Z",
      }],
    });

    await renderScreen(<PeerSupport />);
    expect(await screen.findByText(/Outgoing · Connected · \+919876543210/)).toBeTruthy();
  });
});
