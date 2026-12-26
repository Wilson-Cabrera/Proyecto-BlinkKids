import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { AppIcon } from "@/components/app-icon";
import { radius, useBrandColors } from "@/theme";

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

/**
 * Restrained positive completion emblem for the COMPLETED stage of tests.
 * Animates once on mount from scale(0.92) + opacity(0) on the UI thread (respects reduced motion).
 */
export function CompletionBadge({
  accent,
  accentSoft,
}: {
  accent?: string;
  accentSoft?: string;
}) {
  const brand = useBrandColors();
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(reducedMotion ? 1 : 0.92);
  const opacity = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      scale.set(1);
      opacity.set(1);
      return;
    }

    opacity.set(withTiming(1, { duration: 220, easing: EASE_OUT }));
    scale.set(
      withSpring(1, {
        duration: 380,
        dampingRatio: 0.78,
        reduceMotion: ReduceMotion.System,
      }),
    );
  }, [opacity, reducedMotion, scale]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ scale: scale.get() }],
  }));

  const fg = accent ?? brand.success;
  const bg = accentSoft ?? brand.successSoft;

  return (
    <Animated.View style={[styles.outer, { backgroundColor: bg, borderColor: fg }, animStyle]}>
      <View style={[styles.inner, { backgroundColor: fg }]}>
        <AppIcon name="check" size={24} color={brand.onPrimary} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  outer: {
    width: 60,
    height: 60,
    borderRadius: radius.full,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  inner: {
    width: 42,
    height: 42,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
});
