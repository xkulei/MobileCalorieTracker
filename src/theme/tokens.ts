import { Appearance, Platform } from "react-native";

export const colorScheme = Appearance.getColorScheme() ?? "light";
export const isDarkTheme = colorScheme === "dark";

const lightColors = {
  background: "#edf4ff",
  backgroundStrong: "#e2ecff",
  surface: "#ffffff",
  surfaceAlt: "#f8fbff",
  surfaceMuted: "#f8fafc",
  elevated: "#ffffff",
  heroSurface: "#0f172a",
  text: "#13243a",
  heading: "#0f172a",
  mutedText: "#5f6f86",
  subtleText: "#94a3b8",
  primary: "#0f4c81",
  primaryDeep: "#0b3b64",
  primarySoft: "#d7e9ff",
  accent: "#0e9f9a",
  border: "#d5e2f2",
  borderSoft: "#e2e8f0",
  divider: "#f1f5f9",
  danger: "#c2410c",
  dangerText: "#be123c",
  dangerSoft: "#ffedd5",
  success: "#0f766e",
  successSoft: "#d1fae5",
  warning: "#b45309",
  warningText: "#92400e",
  warningSoft: "#fffbeb",
  input: "#f8fbff",
  overlay: "rgba(0,0,0,0.1)",
  inverseText: "#ffffff"
};

const darkColors: typeof lightColors = {
  background: "#07111f",
  backgroundStrong: "#0c1b2e",
  surface: "#0f1b2d",
  surfaceAlt: "#13243a",
  surfaceMuted: "#111f33",
  elevated: "#152338",
  heroSurface: "#0b1626",
  text: "#e6eef8",
  heading: "#f8fafc",
  mutedText: "#a8b6c9",
  subtleText: "#73859d",
  primary: "#7db7f0",
  primaryDeep: "#4f98d8",
  primarySoft: "#173b5d",
  accent: "#4fd1c5",
  border: "#253851",
  borderSoft: "#30445f",
  divider: "#1d2d43",
  danger: "#fb923c",
  dangerText: "#fda4af",
  dangerSoft: "#3b1f16",
  success: "#5eead4",
  successSoft: "#123f3a",
  warning: "#fbbf24",
  warningText: "#fde68a",
  warningSoft: "#342711",
  input: "#13243a",
  overlay: "rgba(255,255,255,0.12)",
  inverseText: "#ffffff"
};

export type AppColors = typeof lightColors;

export function getThemeColors(preference: "light" | "dark") {
  return preference === "dark" ? darkColors : lightColors;
}

export const colors = getThemeColors(isDarkTheme ? "dark" : "light");

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  pill: 999
};

export const shadow = Platform.select({
  ios: {
    shadowColor: "#0c1e35",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 }
  },
  android: {
    elevation: 2
  },
  default: {}
});
