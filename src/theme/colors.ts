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
    primary: "#0B8E8A",
    primaryDeep: "#086C6A",
    primaryHero: "#097976",
    primaryHeroTint: "rgba(255, 255, 255, 0.16)",
    onPrimaryHero: "#FFFFFF",
    onPrimaryHeroSubtle: "rgba(255, 255, 255, 0.86)",
    heroButtonBg: "#FFFFFF",
    heroButtonFg: "#086C6A",
    primarySoft: "#E3F5F4",
    onPrimary: "#FFFFFF",
    secondary: "#2E6BE6",
    secondaryDeep: "#1F50B8",
    secondarySoft: "#E8F0FF",
    onSecondary: "#FFFFFF",
    canvas: "#F2F6F8",
    surface: "#FFFFFF",
    surfaceMuted: "#E8EFF3",
    textPrimary: "#102130",
    textSecondary: "#4B6175",
    border: "#DAE4EC",
    success: "#159947",
    successSoft: "#E5F7EC",
    warning: "#D47206",
    warningSoft: "#FEF3E2",
    danger: "#D92D20",
    dangerSoft: "#FEECEB",
  },
  dark: {
    primary: "#2DD4BF",
    primaryDeep: "#0D4F4D",
    primaryHero: "#0E4847",
    primaryHeroTint: "rgba(45, 212, 191, 0.16)",
    onPrimaryHero: "#F0FCFB",
    onPrimaryHeroSubtle: "rgba(238, 245, 251, 0.78)",
    heroButtonBg: "#2DD4BF",
    heroButtonFg: "#062423",
    primarySoft: "#113636",
    onPrimary: "#062423",
    secondary: "#60A5FA",
    secondaryDeep: "#173463",
    secondarySoft: "#142A4A",
    onSecondary: "#0A1B33",
    canvas: "#0C151F",
    surface: "#14212F",
    surfaceMuted: "#1B2C3D",
    textPrimary: "#EEF5FB",
    textSecondary: "#97AFC4",
    border: "#233548",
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
