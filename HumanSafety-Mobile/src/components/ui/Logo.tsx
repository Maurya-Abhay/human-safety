import React from "react";
import { Image, Text, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { font as tokenFont, spacing as tokenSpacing } from "@/theme/tokens";

const LOGO_DARK = require("../../../assets/brand/logo-dark.webp");
const LOGO_LIGHT = require("../../../assets/brand/logo-light.webp");

/** HumanSafety mark: the brand shield, dark artwork in dark mode and light artwork in light mode. */
export function LogoMark({ size = 40 }: { size?: number }) {
  const { scheme } = useTheme();
  return (
    <View
      style={{ width: size, height: size, borderRadius: size * 0.33, overflow: "hidden" }}
      accessibilityRole="image"
      accessibilityLabel="HumanSafety"
    >
      <Image source={scheme === "dark" ? LOGO_DARK : LOGO_LIGHT} style={{ width: size, height: size }} resizeMode="cover" fadeDuration={0} />
    </View>
  );
}

export function Wordmark({ size = 22 }: { size?: number }) {
  const theme = useTheme();
  const { colors } = theme;
  const f = theme.font ?? tokenFont;

  return (
    <Text
      accessibilityRole="header"
      style={{ fontSize: size, fontFamily: f.xb, letterSpacing: -0.4, color: colors.navy }}
    >
      Human<Text style={{ color: colors.accent }}>Safety</Text>
    </Text>
  );
}

export function BrandHeader({ size = 36 }: { size?: number }) {
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: s.sm }}>
      <LogoMark size={size} />
      <Wordmark size={size * 0.6} />
    </View>
  );
}