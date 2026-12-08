import React from "react";
import { screen, fireEvent, waitFor } from "@testing-library/react-native";
import { ApiError } from "@/api/errors";
import { renderScreen, mockAuthState } from "./harness";

jest.mock("@/providers/AuthProvider", () => ({ useAuth: () => require("./harness").mockAuthState }));
jest.mock("@/api/instance", () => ({ api: {}, client: {}, configError: null }));
import { LoginForm } from "@/features/auth/LoginForm";

beforeEach(() => jest.clearAllMocks());

describe("LoginForm (shared by both entry points: one backend login)", () => {
  test("rejects a malformed phone locally and never calls the server", async () => {
    await renderScreen(<LoginForm />);
    await fireEvent.changeText(screen.getByLabelText("Phone number"), "123");
    await fireEvent.changeText(screen.getByLabelText("Password"), "whatever-password");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    await screen.findByText(/valid phone number/i);
    expect(mockAuthState.signIn).not.toHaveBeenCalled();
  });

  test("submits E.164 phone + password and shows the credentials message on INVALID_CREDENTIALS", async () => {
    mockAuthState.signIn.mockRejectedValueOnce(new ApiError({ kind: "unauthenticated", status: 401, code: "INVALID_CREDENTIALS", message: "Invalid" }));
    await renderScreen(<LoginForm />);
    await fireEvent.changeText(screen.getByLabelText("Phone number"), "98765 43210");
    await fireEvent.changeText(screen.getByLabelText("Password"), "correct horse battery");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(mockAuthState.signIn).toHaveBeenCalledWith("+919876543210", "correct horse battery"));
    await screen.findByText(/not correct/i);
  });

  test("selects a country with its flag and uses that calling code for the shared sign-in", async () => {
    mockAuthState.signIn.mockResolvedValueOnce(undefined);
    await renderScreen(<LoginForm />);
    await fireEvent.press(screen.getByRole("button", { name: /choose country: india/i }));
    await fireEvent.press(screen.getByRole("button", { name: "United States +1" }));
    await fireEvent.changeText(screen.getByLabelText("Phone number"), "2025550100");
    await fireEvent.changeText(screen.getByLabelText("Password"), "correct horse battery");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(mockAuthState.signIn).toHaveBeenCalledWith("+12025550100", "correct horse battery"));
  });
});
