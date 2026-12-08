import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import * as SystemUI from "expo-system-ui";
import { prefs } from "@/storage/secure";
import {
  darkColors,
  font,
  lightColors,
  radius,
  spacing,
  type ColorTokens,
} from "./tokens";

export type ThemePreference = "system" | "light" | "dark";

interface ThemeContextValue {
  colors: ColorTokens;
  scheme: "light" | "dark";
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
  spacing: typeof spacing;
  radius: typeof radius;
  font: typeof font;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const PREF_KEY = "theme";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [preference, setPref] = useState<ThemePreference>("system");

  useEffect(() => {
    prefs
      .get(PREF_KEY)
      .then((v) => {
        if (v === "light" || v === "dark" || v === "system") setPref(v);
      })
      .catch(() => undefined);
  }, []);

  const scheme: "light" | "dark" =
    preference === "system" ? (system === "dark" ? "dark" : "light") : preference;
  const colors = scheme === "dark" ? darkColors : lightColors;

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => undefined);
  }, [colors.bg]);

  const setPreference = useCallback((p: ThemePreference) => {
    setPref(p);
    prefs.set(PREF_KEY, p).catch(() => undefined);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ colors, scheme, preference, setPreference, spacing, radius, font }),
    [colors, scheme, preference, setPreference]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}