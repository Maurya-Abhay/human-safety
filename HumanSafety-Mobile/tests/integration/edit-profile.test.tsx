import React from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { api, client } from "@/api/instance";
import type { Profile } from "@/api/contracts";
import { renderScreen } from "./harness";

jest.setTimeout(15000);

jest.mock("@/api/instance", () => ({
  api: {
    profile: {
      get: jest.fn(),
      update: jest.fn(),
      uploadAvatar: jest.fn(),
      emailRequest: jest.fn(),
      emailVerify: jest.fn(),
      phoneRequest: jest.fn(),
      phoneVerify: jest.fn(),
    },
  },
  client: { authorizationHeaders: jest.fn() },
  configError: null,
}));
jest.mock("@/providers/AuthProvider", () => ({ useAuth: () => require("./harness").mockAuthState }));
jest.mock("@/config/env", () => ({ env: { apiOrigin: "https://api.test" } }));
jest.mock("expo-image-manipulator", () => ({
  manipulateAsync: jest.fn().mockResolvedValue({
    uri: "file:///profile-photo-normalized.jpg",
    width: 100,
    height: 100,
  }),
  SaveFormat: { JPEG: "jpeg" },
}));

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
  jest.mocked(client.authorizationHeaders).mockResolvedValue({ Authorization: "Bearer test-token" });
  jest.mocked(api.profile.get).mockResolvedValue(originalProfile);
  jest.mocked(api.profile.update).mockResolvedValue({ ...originalProfile, displayName: "Asha Devi" });
  jest.mocked(api.profile.emailRequest).mockResolvedValue({ requested: true });
  jest.mocked(api.profile.emailVerify).mockResolvedValue({ verified: true, email: "asha@example.com" });
  jest.mocked(api.profile.phoneRequest).mockResolvedValue({ requested: true, expiresInSeconds: 600 });
  jest.mocked(api.profile.phoneVerify).mockResolvedValue({ updated: true, phone: "+14155550123" });
});

test("saves the name and verifies a changed email from Edit Profile", async () => {
  await renderScreen(<EditProfile />);
  await fireEvent.press(await screen.findByRole("button", { name: "Edit" }));

  expect(screen.getByDisplayValue("Asha")).toBeTruthy();
  await fireEvent.changeText(await screen.findByLabelText("Your name"), "Asha Devi");
  await fireEvent.press(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(api.profile.update).toHaveBeenCalledWith("Asha Devi"));
  await waitFor(() => expect(screen.getByText("Asha Devi")).toBeTruthy());
  await fireEvent.press(await screen.findByRole("button", { name: "Edit" }));
  await waitFor(() => expect(screen.getByDisplayValue("Asha Devi")).toBeTruthy());
  expect(screen.getByLabelText("Email address")).toBeTruthy();

  await fireEvent.changeText(screen.getByLabelText("Email address"), "asha@example.com");
  await fireEvent.press(screen.getAllByRole("button", { name: "Send code" }).at(-1)!);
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

test("shows the saved email and current phone on the profile", async () => {
  jest.mocked(api.profile.get).mockResolvedValueOnce({ ...originalProfile, email: "asha@example.com", emailVerified: true });
  await renderScreen(<EditProfile />);

  await fireEvent.press(await screen.findByRole("button", { name: "Edit" }));
  expect(screen.getByDisplayValue("Asha")).toBeTruthy();
  expect(screen.getByDisplayValue("asha@example.com")).toBeTruthy();
  expect(screen.getAllByText("+919876543210").length).toBeGreaterThan(0);
  expect(screen.getByDisplayValue("+919876543210")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Choose profile photo" })).toBeTruthy();
});

test("requests and verifies a new phone number before updating the profile", async () => {
  await renderScreen(<EditProfile />);
  const phone = await screen.findByLabelText("Phone number");
  await fireEvent.changeText(phone, "+14155550123");
  await fireEvent.press(screen.getAllByRole("button", { name: "Send code" }).at(0)!);
  await waitFor(() => expect(api.profile.phoneRequest).toHaveBeenCalledWith("+14155550123"));

  await fireEvent.changeText(await screen.findByLabelText("6-digit code"), "123456");
  await fireEvent.press(screen.getAllByRole("button", { name: "Verify" }).at(-1)!);
  await waitFor(() => expect(api.profile.phoneVerify).toHaveBeenCalledWith("+14155550123", "123456"));
});

test("uploads the selected profile photo", async () => {
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({
    canceled: false,
    assets: [{
      uri: "file:///profile-photo.heic",
      fileName: "profile-photo.heic",
      fileSize: 8 * 1024 * 1024,
      mimeType: "image/heic",
      width: 4000,
      height: 3000,
      type: "image",
      assetId: null,
      duration: null,
      base64: null,
      exif: null,
    }],
  });
  jest.mocked(api.profile.uploadAvatar).mockResolvedValue({
    avatarUrl: "/api/v1/profile/avatar?v=1",
    filename: "profile-photo.jpg",
    contentType: "image/jpeg",
    size: 1024,
  });
  const rendered = await renderScreen(<EditProfile />);
  await fireEvent.press(await screen.findByRole("button", { name: "Edit" }));
  await fireEvent.press(screen.getByRole("button", { name: "Choose profile photo" }));

  await waitFor(() => expect(api.profile.uploadAvatar).toHaveBeenCalledTimes(1));
  expect(ImageManipulator.manipulateAsync).toHaveBeenCalledWith("file:///profile-photo.heic", [
    { resize: { width: 1600, height: 1200 } },
  ], {
    compress: 0.82,
    format: "jpeg",
  });
  expect(api.profile.uploadAvatar).toHaveBeenCalledWith(expect.any(FormData));
  expect(await screen.findByText("Profile photo updated.")).toBeTruthy();
  await waitFor(() => {
    expect(rendered.getAllByLabelText("Profile photo").at(-1)?.props.source).toEqual({
      uri: "https://api.test/api/v1/profile/avatar?v=1",
      headers: { Authorization: "Bearer test-token" },
    });
  });
});
