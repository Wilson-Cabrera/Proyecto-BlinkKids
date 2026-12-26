import { useEffect, useState } from "react";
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
import { ThemedText } from "@/components/themed-text";
import type { CalibrationSnapshot } from "@/core";
import { radius, shadows, spacing, useBrandColors } from "@/theme";

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

export function CalibrationGuidanceCard({ snapshot }: { snapshot: CalibrationSnapshot | null }) {
  const brand = useBrandColors();
  const phase = snapshot?.phase ?? "FRAMING";
  const progressRatio = Math.min(1, Math.max(0, snapshot?.phaseProgress ?? 0));
  const blinksDone = snapshot?.guidedBlinksCompleted ?? 0;
  const blinksTarget = snapshot?.guidedBlinksTarget ?? 3;

  const [trackWidth, setTrackWidth] = useState(0);
  const fillWidth = useSharedValue(0);

  useEffect(() => {
    if (trackWidth <= 0) return;
    fillWidth.set(
      withTiming(trackWidth * progressRatio, {
        duration: 160,
        easing: EASE_OUT,
        reduceMotion: ReduceMotion.System,
      }),
    );
  }, [fillWidth, progressRatio, trackWidth]);

  const progressFillStyle = useAnimatedStyle(() => ({
    width: fillWidth.get(),
  }));

  const copy = {
    FRAMING: {
      step: "Paso 1 de 3 · Encuadre",
      title: "Ubicá tu cara dentro del óvalo",
      body: "Cuando el borde se ponga verde, quedate quieto un segundo para calibrar tus ojos.",
    },
    OPEN_BASELINE: {
      step: "Paso 2 de 3 · Ojos abiertos",
      title: "Mirá al frente normalmente (2 s)",
      body: "Mantené tus ojos abiertos y relajados mientras medimos tu línea base.",
    },
    GUIDED_BLINKS: {
      step: "Paso 3 de 3 · Parpadeos guiados",
      title: `Hacé ${blinksTarget} parpadeos completos suaves`,
      body: "Cerrá y abrí los ojos naturalmente tres veces para calibrar tu cierre completo.",
    },
    COMPLETE: {
      step: "¡Calibración lista!",
      title: "Iniciando evaluación...",
      body: "Ajustamos los umbrales a tus ojos. La prueba comienza ahora.",
    },
  }[phase];

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: brand.surface, borderColor: brand.border, boxShadow: shadows.card },
      ]}
    >
      <ThemedText variant="caption" style={{ color: brand.primary, fontWeight: "700" }}>
        {copy.step}
      </ThemedText>
      <ThemedText variant="title" style={{ color: brand.textPrimary }}>
        {copy.title}
      </ThemedText>
      <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
        {copy.body}
      </ThemedText>

      {phase === "GUIDED_BLINKS" || phase === "COMPLETE" ? (
        <View style={styles.blinkDotsRow}>
          {Array.from({ length: blinksTarget }).map((_, idx) => (
            <GuidedBlinkDot key={idx} index={idx} filled={idx < blinksDone} />
          ))}
        </View>
      ) : (
        <View
          onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
          style={[styles.progressTrack, { backgroundColor: brand.border }]}
        >
          <Animated.View
            style={[
              styles.progressFill,
              { backgroundColor: brand.primary },
              progressFillStyle,
            ]}
          />
        </View>
      )}
    </View>
  );
}

function GuidedBlinkDot({ index, filled }: { index: number; filled: boolean }) {
  const brand = useBrandColors();
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (!filled || reducedMotion) {
      scale.set(1);
      return;
    }
    scale.set(0.9);
    scale.set(
      withSpring(1, {
        duration: 320,
        dampingRatio: 0.72,
        reduceMotion: ReduceMotion.System,
      }),
    );
  }, [filled, reducedMotion, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  return (
    <Animated.View
      style={[
        styles.blinkDot,
        {
          backgroundColor: filled ? brand.success : brand.canvas,
          borderColor: filled ? brand.success : brand.border,
        },
        animStyle,
      ]}
    >
      {filled ? (
        <AppIcon name="check" size={20} color={brand.onPrimary} />
      ) : (
        <ThemedText variant="headline" style={{ color: brand.textSecondary }}>
          {index + 1}
        </ThemedText>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.mdLg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.smMd,
  },
  blinkDotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  blinkDot: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  progressTrack: {
    height: 8,
    borderRadius: radius.full,
    overflow: "hidden",
    position: "relative",
  },
  progressFill: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.full,
  },
});
