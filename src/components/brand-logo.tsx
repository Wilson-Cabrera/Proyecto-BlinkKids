import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { radius, spacing, useBrandColors } from "@/theme";
import { ThemedText } from "./themed-text";

type BrandLogoProps = {
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
  animated?: boolean;
};

/**
 * Signature Blink Kids eye emblem matching the clinical PDF mark.
 * Optionally performs a calm, natural blink every ~3.6s on the UI thread (respects reduced motion).
 */
export function BlinkEyeMark({
  size = 44,
  animated = false,
  tone = "default",
}: {
  size?: number;
  animated?: boolean;
  tone?: "default" | "onHero";
}) {
  const brand = useBrandColors();
  const reducedMotion = useReducedMotion();
  const lidScaleY = useSharedValue(1);

  useEffect(() => {
    if (!animated || reducedMotion) {
      lidScaleY.set(1);
      return;
    }

    lidScaleY.set(
      withRepeat(
        withSequence(
          withDelay(2800, withTiming(0.08, { duration: 110, easing: Easing.bezier(0.23, 1, 0.32, 1) })),
          withTiming(1, { duration: 160, easing: Easing.bezier(0.23, 1, 0.32, 1) }),
        ),
        -1,
        false,
      ),
    );
  }, [animated, lidScaleY, reducedMotion]);

  const eyeAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: lidScaleY.get() }],
  }));

  const eyeW = Math.round(size * 0.66);
  const eyeH = Math.round(size * 0.42);
  const irisSize = Math.round(size * 0.27);
  const glintSize = Math.max(3, Math.round(size * 0.08));
  const stroke = Math.max(2, Math.round(size * 0.065));

  const containerBg = tone === "onHero" ? brand.surface : brand.primaryDeep;
  const containerBorder = tone === "onHero" ? brand.primaryHeroTint : brand.primaryDeep;
  const eyeBorder = tone === "onHero" ? brand.primary : brand.accentCyan;
  const eyeBg = tone === "onHero" ? brand.surface : brand.primaryDeep;
  const irisBg = tone === "onHero" ? brand.primary : brand.accentCyan;
  const glintBg = tone === "onHero" ? brand.onPrimary : brand.surface;

  return (
    <View
      style={[
        styles.emblemContainer,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.3),
          borderCurve: "continuous",
          backgroundColor: containerBg,
          borderColor: containerBorder,
        },
      ]}
    >
      <Animated.View
        style={[
          styles.eyeShape,
          {
            width: eyeW,
            height: eyeH,
            borderRadius: eyeH,
            borderWidth: stroke,
            borderColor: eyeBorder,
            backgroundColor: eyeBg,
          },
          eyeAnimatedStyle,
        ]}
      >
        <View
          style={[
            styles.iris,
            {
              width: irisSize,
              height: irisSize,
              borderRadius: radius.full,
              backgroundColor: irisBg,
            },
          ]}
        >
          <View
            style={{
              width: glintSize,
              height: glintSize,
              borderRadius: radius.full,
              backgroundColor: glintBg,
              transform: [{ translateX: -glintSize * 0.35 }, { translateY: -glintSize * 0.35 }],
            }}
          />
        </View>
      </Animated.View>
    </View>
  );
}

/**
 * Decoupled brand logo component.
 * Swap this single component once the final Blink Kids SVG/PNG logo is delivered.
 */
export function BrandLogo({ size = "md", showTagline = false, animated = false }: BrandLogoProps) {
  const brand = useBrandColors();
  const markSize = size === "sm" ? 34 : size === "lg" ? 54 : 42;

  return (
    <View style={styles.container} accessibilityRole="image" accessibilityLabel="Blink Kids">
      <BlinkEyeMark size={markSize} animated={animated} />
      <View style={styles.textGroup}>
        <ThemedText
          variant={size === "lg" ? "title" : "headline"}
          style={{ color: brand.textPrimary }}
        >
          Blink Kids
        </ThemedText>
        {showTagline ? (
          <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
            Salud visual para pantallas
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
  emblemContainer: {
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  eyeShape: {
    alignItems: "center",
    justifyContent: "center",
  },
  iris: {
    alignItems: "center",
    justifyContent: "center",
  },
  textGroup: {
    gap: 1,
  },
});
