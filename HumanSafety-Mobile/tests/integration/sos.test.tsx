import React from "react";
import { screen, fireEvent } from "@testing-library/react-native";
import { ApiError } from "@/api/errors";
import { renderScreen } from "./harness";
import { readQueue } from "@/safety/queue";
import { flushPendingSos } from "@/safety/sos";

const mockApi = { contacts: { list: jest.fn() }, emergencies: { create: jest.fn() } };
jest.mock("@/api/instance", () => ({ get api() { return mockApi; }, client: {}, configError: null }));
jest.mock("@/providers/AuthProvider", () => ({ useAuth: () => require("./harness").mockAuthState }));
jest.mock("expo-router", () => ({ router: { replace: jest.fn(), push: jest.fn() }, useLocalSearchParams: () => ({ category: "medical" }) }));

import SosReview from "@/app/(user)/sos/review";
import { router } from "expo-router";

beforeEach(() => { jest.clearAllMocks(); mockApi.contacts.list.mockResolvedValue({ items: [{ id: "c1", name: "Ravi", relationship: "Brother", state: "active", consent: true, registeredUser: true }], nextCursor: null }); });

describe("SOS review", () => {
  test("shows who will be alerted and sends nothing until the person presses send", async () => {
    await renderScreen(<SosReview />);
    await screen.findByText("Ravi");
    expect(mockApi.emergencies.create).not.toHaveBeenCalled();
    expect(screen.getByText(/not guaranteed/i)).toBeTruthy();
  });

  test("warns clearly when there is nobody to alert", async () => {
    mockApi.contacts.list.mockResolvedValue({ items: [], nextCursor: null });
    await renderScreen(<SosReview />);
    await screen.findByText(/no one will be alerted/i);
  });

  test("a network failure never says 'sent': the SOS is saved, and the automatic retry reuses the SAME idempotency key", async () => {
    mockApi.emergencies.create
      .mockRejectedValueOnce(new ApiError({ kind: "network", code: "NETWORK_ERROR", message: "x" }))
      .mockResolvedValueOnce({ id: "e1", state: "active", recipientCount: 1, deliveryStatus: "queued" });
    await renderScreen(<SosReview />);
    await screen.findByText("Ravi");
    await fireEvent.press(screen.getByRole("button", { name: "Send SOS alert" }));
    await screen.findByText(/SOS saved/i);
    expect(screen.queryByText(/alert sent/i)).toBeNull();
    expect(router.replace).not.toHaveBeenCalled();
    expect(await readQueue()).toHaveLength(1);
    // The phone comes back online: the outbox sends the saved SOS with the key it was first tried with.
    const result = await flushPendingSos();
    expect(result).toEqual({ sent: 1, remaining: 0, stale: 0 });
    const [body1, key1] = mockApi.emergencies.create.mock.calls[0];
    const [body2, key2] = mockApi.emergencies.create.mock.calls[1];
    expect(key1).toMatch(/^sos-/);
    expect(key2).toBe(key1);
    expect(body2).toEqual(body1);
    expect(body1).toEqual({ category: "medical" });
    expect(await readQueue()).toHaveLength(0);
  });

  test("a real rejection from the server is shown and is not queued", async () => {
    mockApi.emergencies.create.mockRejectedValueOnce(new ApiError({ kind: "validation", status: 422, code: "VALIDATION_ERROR", message: "Check the details." }));
    await renderScreen(<SosReview />);
    await screen.findByText("Ravi");
    await fireEvent.press(screen.getByRole("button", { name: "Send SOS alert" }));
    await screen.findByText("Check the details.");
    expect(await readQueue()).toHaveLength(0);
  });

  test("a call-emergency-number fallback is always available", async () => {
    await renderScreen(<SosReview />);
    expect(screen.getByRole("button", { name: "Call 112" })).toBeTruthy();
  });
});
