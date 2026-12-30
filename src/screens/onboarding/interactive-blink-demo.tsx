import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { AppIcon } from "@/components/app-icon";
import { ThemedText } from "@/components/themed-text";
import { radius, shadows, spacing, useBrandColors } from "@/theme";

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

/**
 * Interactive Step 2 showcase: demonstrates how tear-film blur clears right after a blink.
 * Uses layered optical-halo defocus on the UI thread (zero GPU BlurView jank on Android).
 */
export function InteractiveBlinkDemo() {
  const brand = useBrandColors();
  const reducedMotion = useReducedMotion();
  const [isClear, setIsClear] = useState(false);

  // 1 = blurred/hazy, 0 = crystal clear
  const blurLevel = useSharedValue(1);
  const miniEyeScaleY = useSharedValue(1);
  const buttonScale = useSharedValue(1);

  useEffect(() => {
    blurLevel.set(
      withTiming(isClear ? 0 : 1, {
        duration: reducedMotion ? 160 : 320,
        easing: EASE_OUT,
        reduceMotion: ReduceMotion.System,
      }),
    );
  }, [blurLevel, isClear, reducedMotion]);

  const handleToggleBlink = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    if (!reducedMotion) {
      // Quick, organic eyelid blink animation synchronized with clarity recovery
      miniEyeScaleY.set(
        withSequence(
          withTiming(0.08, { duration: 95, easing: EASE_OUT }),
          withTiming(1, { duration: 170, easing: EASE_OUT }),
        ),
      );
      buttonScale.set(
        withSequence(
          withTiming(0.96, { duration: 90, easing: EASE_OUT }),
          withTiming(1, { duration: 150, easing: EASE_OUT }),
        ),
      );
    }

    setIsClear((prev) => !prev);
  }, [buttonScale, miniEyeScaleY, reducedMotion]);

  const mainPhraseStyle = useAnimatedStyle(() => {
    const b = blurLevel.get();
    return {
      opacity: 1 - b * 0.52,
      transform: [{ scale: 1 + b * 0.015 }],
    };
  });

  const haloLeftStyle = useAnimatedStyle(() => {
    const b = blurLevel.get();
    return {
      opacity: b * 0.34,
      transform: [{ translateX: -b * 2.6 }, { translateY: -b * 0.8 }],
    };
  });

  const haloRightStyle = useAnimatedStyle(() => {
    const b = blurLevel.get();
    return {
      opacity: b * 0.34,
      transform: [{ translateX: b * 2.6 }, { translateY: b * 0.8 }],
    };
  });

  const miniEyeStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: miniEyeScaleY.get() }],
  }));

  const pillBtnStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.get() }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        isClear
          ? "Vista nítida. Tocá para volver a ver nublado."
          : "Vista nublada. Tocá para probar cómo un parpadeo aclara la vista."
      }
      onPress={handleToggleBlink}
      style={[
        styles.card,
        {
          backgroundColor: brand.surface,
          boxShadow: shadows.card,
        },
      ]}
    >
      {/* Animated mini-eye emblem that blinks when tapped */}
      <View
        style={[
          styles.eyeBadge,
          {
            backgroundColor: isClear ? brand.primaryDeep : brand.secondarySoft,
          },
        ]}
      >
        <Animated.View style={miniEyeStyle}>
          <AppIcon
            name="eye"
            size={26}
            color={isClear ? brand.accentCyan : brand.secondary}
          />
        </Animated.View>
      </View>

      {/* Layered optical defocus phrase */}
      <View style={styles.phraseStage}>
        <View style={styles.phraseBox}>
          <Animated.View pointerEvents="none" style={[styles.haloLayer, haloLeftStyle]}>
            <ThemedText
              variant="title"
              style={[styles.phraseText, { color: brand.textPrimary }]}
            >
              Las estrellas brillan cuando parpadeás
            </ThemedText>
          </Animated.View>

          <Animated.View pointerEvents="none" style={[styles.haloLayer, haloRightStyle]}>
            <ThemedText
              variant="title"
              style={[styles.phraseText, { color: brand.textPrimary }]}
            >
              Las estrellas brillan cuando parpadeás
            </ThemedText>
          </Animated.View>

          <Animated.View style={mainPhraseStyle}>
            <ThemedText
              variant="title"
              style={[styles.phraseText, { color: brand.textPrimary }]}
            >
              Las estrellas brillan cuando parpadeás
            </ThemedText>
          </Animated.View>
        </View>

        <ThemedText
          variant="caption"
          style={{
            color: isClear ? brand.primary : brand.textSecondary,
            textAlign: "center",
            fontWeight: isClear ? "600" : "500",
          }}
        >
          {isClear
            ? "¡Listo! Un parpadeo completo devuelve la nitidez al instante"
            : "Tocá para ver cómo un parpadeo aclara la vista"}
        </ThemedText>
      </View>

      {/* Tactile interactive pill */}
      <Animated.View
        style={[
          styles.actionPill,
          {
            backgroundColor: isClear ? brand.surfaceMuted : brand.secondary,
          },
          pillBtnStyle,
        ]}
      >
        <AppIcon
          name={isClear ? "check" : "eye"}
          size={16}
          color={isClear ? brand.primary : brand.onSecondary}
        />
        <ThemedText
          variant="subhead"
          style={{
            color: isClear ? brand.textPrimary : brand.onSecondary,
            fontWeight: "600",
          }}
        >
          {isClear ? "Ver nublado otra vez" : "Probar parpadeo"}
        </ThemedText>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xxl,
    borderCurve: "continuous",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    alignItems: "center",
    gap: spacing.lg,
  },
  eyeBadge: {
    width: 58,
    height: 58,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  phraseStage: {
    alignItems: "center",
    gap: spacing.smMd,
    alignSelf: "stretch",
  },
  phraseBox: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xs,
  },
  haloLayer: {
    position: "absolute",
    top: 0,
    left: spacing.xs,
    right: spacing.xs,
  },
  phraseText: {
    textAlign: "center",
    fontSize: 23,
    lineHeight: 30,
  },
  actionPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: 12,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    minHeight: 44,
  },
});
