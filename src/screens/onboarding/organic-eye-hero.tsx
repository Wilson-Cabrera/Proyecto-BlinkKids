import * as Haptics from "expo-haptics";
import { useCallback, useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { radius, useBrandColors } from "@/theme";

const BLINK_EASE = Easing.bezier(0.23, 1, 0.32, 1);

/**
 * Expressive, organic blinking eye illustration built for Step 1 of Onboarding.
 * Runs 100% on the UI thread (transform + opacity only) and blinks immediately when tapped.
 */
export function OrganicEyeHero() {
  const brand = useBrandColors();
  const reducedMotion = useReducedMotion();

  const lidScaleY = useSharedValue(1);
  const irisX = useSharedValue(0);
  const irisY = useSharedValue(0);
  const glowScale = useSharedValue(1);
  const glowOpacity = useSharedValue(0.28);
  const tapPulse = useSharedValue(1);

  const startIdleLoops = useCallback(() => {
    if (reducedMotion) {
      lidScaleY.set(1);
      irisX.set(0);
      irisY.set(0);
      glowScale.set(1);
      glowOpacity.set(0.28);
      return;
    }

    // Natural asymmetric blink every ~4.1s
    lidScaleY.set(
      withRepeat(
        withSequence(
          withDelay(
            3200,
            withTiming(0.07, {
              duration: 105,
              easing: BLINK_EASE,
              reduceMotion: ReduceMotion.System,
            }),
          ),
          withTiming(1, {
            duration: 175,
            easing: BLINK_EASE,
            reduceMotion: ReduceMotion.System,
          }),
        ),
        -1,
        false,
      ),
    );

    // Calm, organic iris exploration
    irisX.set(
      withRepeat(
        withSequence(
          withDelay(1200, withTiming(7, { duration: 1100, easing: Easing.inOut(Easing.ease) })),
          withDelay(1500, withTiming(-6, { duration: 1200, easing: Easing.inOut(Easing.ease) })),
          withDelay(1100, withTiming(0, { duration: 1000, easing: Easing.inOut(Easing.ease) })),
        ),
        -1,
        false,
      ),
    );
    irisY.set(
      withRepeat(
        withSequence(
          withDelay(1800, withTiming(-3, { duration: 1000, easing: Easing.inOut(Easing.ease) })),
          withDelay(1600, withTiming(2, { duration: 1100, easing: Easing.inOut(Easing.ease) })),
          withDelay(900, withTiming(0, { duration: 900, easing: Easing.inOut(Easing.ease) })),
        ),
        -1,
        false,
      ),
    );

    // Breathing Cyan optical aura
    glowScale.set(
      withRepeat(
        withSequence(
          withTiming(1.07, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.96, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      ),
    );
    glowOpacity.set(
      withRepeat(
        withSequence(
          withTiming(0.42, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.22, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      ),
    );
  }, [glowOpacity, glowScale, irisX, irisY, lidScaleY, reducedMotion]);

  useEffect(() => {
    startIdleLoops();
  }, [startIdleLoops]);

  const handleTapBlink = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (reducedMotion) return;

    tapPulse.set(
      withSequence(
        withTiming(0.95, { duration: 90, easing: BLINK_EASE }),
        withTiming(1.03, { duration: 160, easing: BLINK_EASE }),
        withTiming(1, { duration: 180, easing: BLINK_EASE }),
      ),
    );

    // Immediate interactive blink, then resume natural loop
    lidScaleY.set(
      withSequence(
        withTiming(0.06, { duration: 95, easing: BLINK_EASE }),
        withTiming(1, { duration: 165, easing: BLINK_EASE }),
        withRepeat(
          withSequence(
            withDelay(3200, withTiming(0.07, { duration: 105, easing: BLINK_EASE })),
            withTiming(1, { duration: 175, easing: BLINK_EASE }),
          ),
          -1,
          false,
        ),
      ),
    );
  }, [lidScaleY, reducedMotion, tapPulse]);

  const auraStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.get(),
    transform: [{ scale: glowScale.get() }],
  }));

  const stagePulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: tapPulse.get() }],
  }));

  const eyeLidStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: lidScaleY.get() }],
  }));

  const irisStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: irisX.get() }, { translateY: irisY.get() }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Ojo animado de Blink Kids. Tocá para hacerlo parpadear."
      onPress={handleTapBlink}
      style={styles.touchStage}
    >
      {/* Soft breathing Cyan optical glow */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.auraOuter,
          { backgroundColor: brand.accentCyan },
          auraStyle,
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.auraInner,
          { backgroundColor: "#174FF8" },
          auraStyle,
        ]}
      />

      <Animated.View style={[styles.eyeAssembly, stagePulseStyle]}>
        {/* Gentle upper brow arc */}
        <View
          pointerEvents="none"
          style={[styles.browArc, { borderColor: "rgba(35, 212, 252, 0.34)" }]}
        />

        {/* Animated blinking almond eye */}
        <Animated.View
          style={[
            styles.sclera,
            {
              backgroundColor: "#F6F8FC",
              borderColor: brand.accentCyan,
            },
            eyeLidStyle,
          ]}
        >
          <Animated.View
            style={[
              styles.irisOuter,
              { backgroundColor: "#174FF8" },
              irisStyle,
            ]}
          >
            <View style={[styles.pupil, { backgroundColor: "#091E64" }]} />
            <View style={[styles.glintPrimary, { backgroundColor: brand.accentCyan }]} />
            <View style={styles.glintSecondary} />
          </Animated.View>
        </Animated.View>

        {/* Subtle warm lower cheek curve */}
        <View
          pointerEvents="none"
          style={[styles.lowerCurve, { borderColor: "rgba(184, 195, 255, 0.38)" }]}
        />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  touchStage: {
    width: 248,
    height: 210,
    alignItems: "center",
    justifyContent: "center",
  },
  auraOuter: {
    position: "absolute",
    width: 196,
    height: 196,
    borderRadius: radius.full,
  },
  auraInner: {
    position: "absolute",
    width: 144,
    height: 144,
    borderRadius: radius.full,
  },
  eyeAssembly: {
    alignItems: "center",
    justifyContent: "center",
  },
  browArc: {
    position: "absolute",
    top: -22,
    width: 152,
    height: 44,
    borderTopWidth: 3,
    borderRadius: radius.full,
  },
  sclera: {
    width: 198,
    height: 112,
    borderRadius: 68,
    borderWidth: 3.5,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  irisOuter: {
    width: 72,
    height: 72,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  pupil: {
    width: 42,
    height: 42,
    borderRadius: radius.full,
  },
  glintPrimary: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 15,
    height: 15,
    borderRadius: radius.full,
  },
  glintSecondary: {
    position: "absolute",
    bottom: 16,
    left: 16,
    width: 7,
    height: 7,
    borderRadius: radius.full,
    backgroundColor: "rgba(246, 248, 252, 0.88)",
  },
  lowerCurve: {
    position: "absolute",
    bottom: -18,
    width: 84,
    height: 22,
    borderBottomWidth: 2.5,
    borderRadius: radius.full,
  },
});
