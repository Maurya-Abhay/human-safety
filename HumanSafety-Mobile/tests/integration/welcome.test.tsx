import React from "react";
import { fireEvent, screen } from "@testing-library/react-native";
import { renderScreen } from "./harness";
import Welcome from "@/app/(auth)/welcome";

test("lets a new user choose Hindi from the welcome screen", async () => {
  await renderScreen(<Welcome />);

  await fireEvent.press(screen.getByRole("button", { name: "Language" }));
  await fireEvent.press(await screen.findByRole("button", { name: "हिन्दी" }));

  expect(await screen.findByText("आपका सुरक्षा नेटवर्क")).toBeTruthy();
  expect(screen.getByRole("button", { name: "शुरू करें" })).toBeTruthy();
});
