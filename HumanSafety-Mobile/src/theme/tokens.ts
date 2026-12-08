export type ThemeMode = "dark" | "light";

export interface ColorTokens {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textOnPrimary: string;
  primary: string;
  primaryEnd: string;
  primarySoft: string;
  accent: string;
  navy: string;
  glow: string;
  success: string;
  successSoft: string;
  successBorder: string;
  warning: string;
  warningSoft: string;
  warningBorder: string;
  danger: string;
  dangerSoft: string;
  dangerBorder: string;
  info: string;
  infoSoft: string;
  infoBorder: string;
  sosStart: string;
  sosEnd: string;
  tabBar: string;
  overlay: string;
}

/** Dark is the signature look; light keeps the same blue system on a clean base. */
export const darkColors: ColorTokens = {
  bg: "#080F20",
  surface: "#111E32",
  surfaceAlt: "#15243A",
  border: "#2D405B",
  borderStrong: "#324A6A",
  text: "#F5F8FF",
  textMuted: "#A6B5CC",
  textOnPrimary: "#071427",
  primary: "#398BFF",
  primaryEnd: "#43C9F5",
  primarySoft: "#172C46",
  accent: "#65CEFF",
  navy: "#F5F8FF",
  glow: "#172F4E",
  success: "#67E8B6",
  successSoft: "#12332B",
  successBorder: "#246854",
  warning: "#FBBF24",
  warningSoft: "#2B2410",
  warningBorder: "#6B5316",
  danger: "#FDA4AF",
  dangerSoft: "#261320",
  dangerBorder: "#7A2B43",
  info: "#65CEFF",
  infoSoft: "#162942",
  infoBorder: "#2F4D72",
  sosStart: "#E5322D",
  sosEnd: "#C41E28",
  tabBar: "#0B1527",
  overlay: "rgba(2,6,16,0.72)",
};

export const lightColors: ColorTokens = {
  bg: "#F4F7FC",
  surface: "#FFFFFF",
  surfaceAlt: "#EAF0F9",
  border: "#DCE4F0",
  borderStrong: "#C9D6E8",
  text: "#0B1730",
  textMuted: "#55657F",
  textOnPrimary: "#FFFFFF",
  primary: "#2F7BF5",
  primaryEnd: "#28B5E8",
  primarySoft: "#E4EEFF",
  accent: "#1D63D6",
  navy: "#0B1730",
  glow: "#E3EEFF",
  success: "#0B7A55",
  successSoft: "#E3F7EE",
  successBorder: "#A6E3C9",
  warning: "#92400E",
  warningSoft: "#FEF3C7",
  warningBorder: "#F5D98B",
  danger: "#D6283B",
  dangerSoft: "#FDECEF",
  dangerBorder: "#F6B8C1",
  info: "#1D63D6",
  infoSoft: "#E4EEFF",
  infoBorder: "#B9D2FA",
  sosStart: "#E5322D",
  sosEnd: "#C41E28",
  tabBar: "#FFFFFF",
  overlay: "rgba(11,23,48,0.5)",
};

export const themes = {
  dark: darkColors,
  light: lightColors,
} as const satisfies Record<ThemeMode, ColorTokens>;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 12,
  md: 16,
  lg: 22,
  pill: 999,
} as const;

export const font = {
  m: "Manrope_500Medium",
  sb: "Manrope_600SemiBold",
  b: "Manrope_700Bold",
  xb: "Manrope_800ExtraBold",
} as const;

export const type = {
  caption: { fontSize: 12, lineHeight: 16, fontFamily: font.sb },
  small: { fontSize: 13, lineHeight: 18, fontFamily: font.m },
  body: { fontSize: 15, lineHeight: 22, fontFamily: font.m },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontFamily: font.b },
  title: { fontSize: 17, lineHeight: 24, fontFamily: font.xb },
  heading: { fontSize: 24, lineHeight: 30, fontFamily: font.xb, letterSpacing: -0.5 },
  label: { fontSize: 12.5, lineHeight: 18, fontFamily: font.b },
} as const;

export type TypeVariant = keyof typeof type;

export interface AppTheme {
  mode: ThemeMode;
  colors: ColorTokens;
  spacing: typeof spacing;
  radius: typeof radius;
  font: typeof font;
  type: typeof type;
}
