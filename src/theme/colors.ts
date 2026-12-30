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
    default: "#091E64",
  })!,
  secondaryLabel: Platform.select({
    ios: Color.ios.secondaryLabel,
    android: Color.android.dynamic.onSurfaceVariant,
    default: "#465685",
  })!,
  separator: Platform.select({
    ios: Color.ios.separator,
    android: Color.android.dynamic.outlineVariant,
    default: "#D5DFF0",
  })!,
  systemBackground: Platform.select({
    ios: Color.ios.systemBackground,
    android: Color.android.dynamic.surface,
    default: "#F6F8FC",
  })!,
  secondaryBackground: Platform.select({
    ios: Color.ios.secondarySystemBackground,
    android: Color.android.dynamic.surfaceContainerLow,
    default: "#FFFFFF",
  })!,
  onTint: "#FFFFFF",
} as const;

/**
 * High-contrast camera HUD overlay tokens (used over live camera video in both modes).
 * Uses Deep Navy (#091E64) translucent scrims and Bright Cyan (#23D4FC) optical guide highlights.
 */
export const cameraHudColors = {
  badgeOk: "rgba(9, 30, 100, 0.90)",
  badgeWarn: "rgba(184, 98, 11, 0.92)",
  badgeNeutral: "rgba(9, 30, 100, 0.84)",
  badgeText: "#F6F8FC",
  guideOk: "#23D4FC",
  guideOkSoft: "rgba(35, 212, 252, 0.35)",
  guideIdle: "rgba(246, 248, 252, 0.72)",
  dockBg: "rgba(9, 30, 100, 0.94)",
  dockControlBg: "rgba(24, 42, 111, 0.92)",
  dockText: "#F6F8FC",
  dockSubtle: "#B8C3FF",
  topScrim: "rgba(9, 30, 100, 0.42)",
  topPillBg: "rgba(246, 248, 252, 0.92)",
  topPillText: "#091E64",
} as const;

/**
 * Blink Kids official 4-color brand palette:
 * - Azul Marino Profundo (#091E64): brand anchor, primary ink, deep dock, dark-mode base
 * - Azul Eléctrico (#174FF8): primary CTA & Module 1 (Análisis del Parpadeo)
 * - Violeta Intenso (#682BED): secondary interactive accent & Module 2 (Visual Stability Test)
 * - Cyan Brillante (#23D4FC): luminous optical highlight on dark/camera surfaces (never small text on white)
 */
export const brandPalette = {
  light: {
    primary: "#174FF8",
    primaryDeep: "#091E64",
    primaryHero: "#091E64",
    primaryHeroTint: "rgba(35, 212, 252, 0.16)",
    onPrimaryHero: "#F6F8FC",
    onPrimaryHeroSubtle: "#B8C3FF",
    heroButtonBg: "#174FF8",
    heroButtonFg: "#FFFFFF",
    primarySoft: "#E6EDFF",
    onPrimary: "#FFFFFF",
    secondary: "#682BED",
    secondaryDeep: "#4A18B8",
    secondarySoft: "#EFE8FF",
    onSecondary: "#FFFFFF",
    accentCyan: "#23D4FC",
    canvas: "#F6F8FC",
    surface: "#FFFFFF",
    surfaceMuted: "#EDF2FB",
    textPrimary: "#091E64",
    textSecondary: "#465685",
    border: "#D5DFF0",
    success: "#16804A",
    successSoft: "#DCF5E7",
    warning: "#B8620B",
    warningSoft: "#FDF0DC",
    danger: "#C92434",
    dangerSoft: "#FDE8EA",
  },
  dark: {
    primary: "#6B93FF",
    primaryDeep: "#091E64",
    primaryHero: "#0E2573",
    primaryHeroTint: "rgba(35, 212, 252, 0.18)",
    onPrimaryHero: "#F6F8FC",
    onPrimaryHeroSubtle: "#B8C3FF",
    heroButtonBg: "#23D4FC",
    heroButtonFg: "#091E64",
    primarySoft: "#182F80",
    onPrimary: "#05113D",
    secondary: "#B89BFF",
    secondaryDeep: "#3C1594",
    secondarySoft: "#281B68",
    onSecondary: "#19064A",
    accentCyan: "#23D4FC",
    canvas: "#061342",
    surface: "#0E2266",
    surfaceMuted: "#182D78",
    textPrimary: "#F6F8FC",
    textSecondary: "#B8C3FF",
    border: "#2A3E8C",
    success: "#4ADE80",
    successSoft: "#113A28",
    warning: "#FBBF24",
    warningSoft: "#3E2D10",
    danger: "#F87171",
    dangerSoft: "#421822",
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
