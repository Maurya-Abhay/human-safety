import React from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { api } from "@/api/instance";
import type { Profile } from "@/api/contracts";
import { renderScreen } from "./harness";

jest.mock("@/api/instance", () => ({
  api: {
    profile: {
      get: jest.fn(),
      update: jest.fn(),
      uploadAvatar: jest.fn(),
      emailRequest: jest.fn(),
      emailVerify: jest.fn(),
    },
  },
  client: { authorizationHeaders: jest.fn() },
  configError: null,
}));
jest.mock("@/providers/AuthProvider", () => ({ useAuth: () => require("./harness").mockAuthState }));

import EditProfile from "@/app/(user)/settings/edit-profile";

const originalProfile: Profile = {
  id: "user-1",
  displayName: "Asha",
  phone: "+919876543210",
  email: null,
  emailVerified: false,
  vipActive: false,
  createdAt: null,
  avatarUrl: null,
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(api.profile.get).mockResolvedValue(originalProfile);
  jest.mocked(api.profile.update).mockResolvedValue({ ...originalProfile, displayName: "Asha Devi" });
  jest.mocked(api.profile.emailRequest).mockResolvedValue({ requested: true });
  jest.mocked(api.profile.emailVerify).mockResolvedValue({ verified: true, email: "asha@example.com" });
});

test("saves the name and verifies a changed email from Edit Profile", async () => {
  await renderScreen(<EditProfile />);
  await fireEvent.press(await screen.findByRole("button", { name: "Edit" }));

  await fireEvent.changeText(await screen.findByLabelText("Your name"), "Asha Devi");
  await fireEvent.press(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(api.profile.update).toHaveBeenCalledWith("Asha Devi"));
  expect(screen.getByLabelText("Email address")).toBeTruthy();

  await fireEvent.changeText(screen.getByLabelText("Email address"), "asha@example.com");
  await fireEvent.press(screen.getByRole("button", { name: "Send code" }));
  await waitFor(() => expect(api.profile.emailRequest).toHaveBeenCalledWith("asha@example.com"));

  await fireEvent.changeText(screen.getByLabelText("6-digit code"), "123456");
  // "Verify" exists on the screen and in the code modal; the modal button is rendered last.
  await fireEvent.press(screen.getAllByRole("button", { name: "Verify" }).at(-1)!);
  await waitFor(() => expect(api.profile.emailVerify).toHaveBeenCalledWith("asha@example.com", "123456"));
});

test("shows a retry action when profile loading fails", async () => {
  jest.mocked(api.profile.get).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(originalProfile);
  await renderScreen(<EditProfile />);

  await fireEvent.press(await screen.findByRole("button", { name: "Try again" }));
  await fireEvent.press(await screen.findByRole("button", { name: "Edit" }));
  await screen.findByLabelText("Your name");
});

test("shows the saved email and phone as read-only profile data", async () => {
  jest.mocked(api.profile.get).mockResolvedValueOnce({ ...originalProfile, email: "asha@example.com", emailVerified: true });
  await renderScreen(<EditProfile />);

  await fireEvent.press(await screen.findByRole("button", { name: "Edit" }));
  expect(screen.getByDisplayValue("asha@example.com")).toBeTruthy();
  expect(screen.getAllByText("+919876543210").length).toBeGreaterThan(0);
  expect(screen.queryByLabelText("Phone number")).toBeNull();
  expect(screen.getByRole("button", { name: "Choose profile photo" })).toBeTruthy();
});
