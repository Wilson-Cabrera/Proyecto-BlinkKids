import { StyleSheet, View } from "react-native";
import { radius, spacing, useBrandColors } from "@/theme";
import { ThemedText } from "./themed-text";

type BrandLogoProps = {
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
};

/**
 * Decoupled brand logo placeholder.
 * Swap this single component once the final Blink Kids SVG/PNG logo is delivered.
 */
export function BrandLogo({ size = "md", showTagline = false }: BrandLogoProps) {
  const brand = useBrandColors();
  const markSize = size === "sm" ? 32 : size === "lg" ? 56 : 42;

  return (
    <View style={styles.container} accessibilityRole="image" accessibilityLabel="Blink Kids">
      <View
        style={[
          styles.mark,
          {
            width: markSize,
            height: markSize,
            backgroundColor: brand.primarySoft,
            borderColor: brand.primary,
          },
        ]}
      >
        <View style={[styles.pupil, { backgroundColor: brand.primary }]} />
      </View>
      <View style={styles.textGroup}>
        <ThemedText
          variant={size === "lg" ? "title" : "headline"}
          style={{ color: brand.textPrimary }}
        >
          Blink Kids
        </ThemedText>
        {showTagline ? (
          <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
            Salud visual para niños
          </ThemedText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.smMd,
  },
  mark: {
    borderRadius: radius.full,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  pupil: {
    width: "42%",
    height: "42%",
    borderRadius: radius.full,
  },
  textGroup: {
    gap: 2,
  },
});
