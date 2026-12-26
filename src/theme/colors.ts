import { Color } from "expo-router";
import { Platform, useColorScheme } from "react-native";

/**
 * Platform semantic colors (static-safe).
 * Automatically resolve on-device and adapt to light/dark mode.
 */
export const colors = {
  label: Platform.select({
    ios: Color.ios.label,
    android: Color.android.dynamic.onSurface,
    default: "#142433",
  })!,
  secondaryLabel: Platform.select({
    ios: Color.ios.secondaryLabel,
    android: Color.android.dynamic.onSurfaceVariant,
    default: "#4A6074",
  })!,
  separator: Platform.select({
    ios: Color.ios.separator,
    android: Color.android.dynamic.outlineVariant,
    default: "#D6E1EA",
  })!,
  systemBackground: Platform.select({
    ios: Color.ios.systemBackground,
    android: Color.android.dynamic.surface,
    default: "#F5F8FA",
  })!,
  secondaryBackground: Platform.select({
    ios: Color.ios.secondarySystemBackground,
    android: Color.android.dynamic.surfaceContainerLow,
    default: "#FCFDFE",
  })!,
  onTint: "#FFFFFF",
} as const;

/**
 * High-contrast camera HUD overlay tokens (used over live camera video in both modes).
 */
export const cameraHudColors = {
  badgeOk: "rgba(22, 163, 74, 0.92)",
  badgeWarn: "rgba(217, 119, 6, 0.92)",
  badgeNeutral: "rgba(20, 36, 51, 0.78)",
  badgeText: "#FFFFFF",
  guideOk: "rgba(74, 222, 128, 0.92)",
  guideIdle: "rgba(255, 255, 255, 0.75)",
} as const;

/**
 * Blink Kids brand palette (PROVISIONAL).
 * Replace these values in this single file once the client's final brand palette is approved.
 * Designed for pediatric visual comfort: soft non-glare light surfaces and calming clinical tones.
 */
export const brandPalette = {
  light: {
    primary: "#0F9D9A",
    primarySoft: "#E6F7F6",
    onPrimary: "#FFFFFF",
    secondary: "#3B82F6",
    secondarySoft: "#EAF2FF",
    onSecondary: "#FFFFFF",
    canvas: "#F5F8FA",
    surface: "#FCFDFE",
    textPrimary: "#142433",
    textSecondary: "#4A6074",
    border: "#DCE6EE",
    success: "#16A34A",
    successSoft: "#E8F8EE",
    warning: "#D97706",
    warningSoft: "#FEF4E6",
    danger: "#DC2626",
    dangerSoft: "#FEECEC",
  },
  dark: {
    primary: "#2DD4BF",
    primarySoft: "#113837",
    onPrimary: "#062423",
    secondary: "#60A5FA",
    secondarySoft: "#142A4A",
    onSecondary: "#0A1B33",
    canvas: "#0E1721",
    surface: "#162332",
    textPrimary: "#EDF4FA",
    textSecondary: "#9CB2C7",
    border: "#25374B",
    success: "#4ADE80",
    successSoft: "#123522",
    warning: "#FBBF24",
    warningSoft: "#3B2B10",
    danger: "#F87171",
    dangerSoft: "#3F1818",
  },
} as const;

export type BrandColors = (typeof brandPalette)["light"] | (typeof brandPalette)["dark"];

/**
 * Hook-only brand tokens. Use inside components for brand-tinted elements,
 * charts, and Reanimated styles (never pass PlatformColor to Reanimated).
 */
export function useBrandColors(): BrandColors {
  const scheme = useColorScheme();
  return brandPalette[scheme === "dark" ? "dark" : "light"];
}
