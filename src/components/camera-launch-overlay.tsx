import * as Haptics from "expo-haptics";
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppIcon, type AppIconName } from "@/components/app-icon";
import { Button } from "@/components/button";
import { ThemedText } from "@/components/themed-text";
import { cameraHudColors, radius, spacing, useBrandColors } from "@/theme";

interface CameraLaunchOverlayProps {
  title: string;
  subtitle?: string;
  profileLabel: string;
  framingStatusLabel: string;
  framingOk: boolean;
  activityLabel: string;
  activityIcon: AppIconName;
  durationLabel: string;
  accent?: "primary" | "secondary";
  errorMessage?: string | null;
  nativeSupported: boolean;
  canStart: boolean;
  onBack: () => void;
  onOpenOptions: () => void;
  onStart: () => void;
}

/**
 * Option A (Full-bleed Camera-First) overlay rendered directly on top of the live
 * front camera feed: translucent back/profile chrome, organic breathing Cyan oval guide,
 * live distance status pill, and floating Deep Navy bottom dock with 1-tap start.
 */
export function CameraLaunchOverlay({
  title,
  subtitle,
  profileLabel,
  framingStatusLabel,
  framingOk,
  activityLabel,
  activityIcon,
  durationLabel,
  accent = "primary",
  errorMessage,
  nativeSupported,
  canStart,
  onBack,
  onOpenOptions,
  onStart,
}: CameraLaunchOverlayProps) {
  const brand = useBrandColors();
  const reducedMotion = useReducedMotion();
  const breatheScale = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) {
      breatheScale.set(1);
      return;
    }
    breatheScale.set(
      withRepeat(
        withSequence(
          withTiming(1.025, {
            duration: 1800,
            easing: Easing.inOut(Easing.ease),
            reduceMotion: ReduceMotion.System,
          }),
          withTiming(1, {
            duration: 1800,
            easing: Easing.inOut(Easing.ease),
            reduceMotion: ReduceMotion.System,
          }),
        ),
        -1,
        false,
      ),
    );
  }, [breatheScale, reducedMotion]);

  const ovalAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: breatheScale.get() }],
  }));

  return (
    <View style={styles.overlayRoot} pointerEvents="box-none">
      {/* Top translucent navigation bar & active profile pill */}
      <SafeAreaView edges={["top"]} style={styles.topSafe} pointerEvents="box-none">
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver"
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onBack();
            }}
            hitSlop={8}
            style={({ pressed }) => [
              styles.backBtn,
              {
                backgroundColor: cameraHudColors.topPillBg,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            <AppIcon name="back" size={18} color={cameraHudColors.topPillText} />
          </Pressable>

          <View
            style={[
              styles.profilePill,
              { backgroundColor: cameraHudColors.topPillBg },
            ]}
          >
            <View
              style={[
                styles.profileIconBadge,
                { backgroundColor: accent === "secondary" ? brand.secondarySoft : brand.primarySoft },
              ]}
            >
              <AppIcon
                name="user"
                size={13}
                color={accent === "secondary" ? brand.secondary : brand.primary}
              />
            </View>
            <ThemedText
              variant="caption"
              style={{ color: cameraHudColors.topPillText, fontWeight: "600" }}
              numberOfLines={1}
            >
              {profileLabel}
            </ThemedText>
          </View>
        </View>
      </SafeAreaView>

      {/* Center breathing face-framing guide + live distance chip */}
      <View style={styles.centerStage} pointerEvents="none">
        <Animated.View style={[styles.ovalWrapper, ovalAnimatedStyle]}>
          <View
            style={[
              styles.ovalOuterHalo,
              {
                borderColor: framingOk
                  ? cameraHudColors.guideOkSoft
                  : "rgba(246, 248, 252, 0.22)",
              },
            ]}
          >
            <View
              style={[
                styles.ovalInnerRing,
                {
                  borderColor: framingOk
                    ? cameraHudColors.guideOk
                    : cameraHudColors.guideIdle,
                },
              ]}
            />
          </View>
        </Animated.View>

        <View
          style={[
            styles.statusPill,
            {
              backgroundColor: framingOk
                ? cameraHudColors.badgeOk
                : cameraHudColors.badgeNeutral,
            },
          ]}
        >
          {framingOk ? (
            <View style={[styles.statusCheckDot, { backgroundColor: cameraHudColors.guideOk }]}>
              <AppIcon name="check" size={11} color="#091E64" />
            </View>
          ) : (
            <View style={[styles.statusIdleDot, { backgroundColor: cameraHudColors.guideIdle }]} />
          )}
          <ThemedText
            variant="caption"
            style={{ color: cameraHudColors.badgeText, fontWeight: "600" }}
          >
            {framingStatusLabel}
          </ThemedText>
        </View>
      </View>

      {/* Floating Deep Navy bottom dock */}
      <SafeAreaView edges={["bottom"]} style={styles.bottomSafe}>
        <View style={[styles.dock, { backgroundColor: cameraHudColors.dockBg }]}>
          <View style={styles.dockTitleBlock}>
            <ThemedText variant="title" style={{ color: cameraHudColors.dockText }}>
              {title}
            </ThemedText>
            {subtitle ? (
              <ThemedText variant="caption" style={{ color: cameraHudColors.dockSubtle }}>
                {subtitle}
              </ThemedText>
            ) : null}
          </View>

          {!nativeSupported ? (
            <View style={[styles.alertStrip, { backgroundColor: brand.warningSoft }]}>
              <ThemedText variant="caption" style={{ color: brand.warning, fontWeight: "600" }}>
                El motor nativo requiere el build instalado en tu celular.
              </ThemedText>
            </View>
          ) : null}

          {errorMessage ? (
            <View style={[styles.alertStrip, { backgroundColor: brand.dangerSoft }]}>
              <ThemedText variant="caption" style={{ color: brand.danger, fontWeight: "600" }}>
                {errorMessage}
              </ThemedText>
            </View>
          ) : null}

          {/* Compact 1-tap selector for activity & duration */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Cambiar actividad o duración: ${activityLabel}, ${durationLabel}`}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onOpenOptions();
            }}
            style={({ pressed }) => [
              styles.optionsTrigger,
              {
                backgroundColor: cameraHudColors.dockControlBg,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <View style={styles.optionsTriggerLeft}>
              <AppIcon name={activityIcon} size={17} color={cameraHudColors.guideOk} />
              <ThemedText
                variant="subhead"
                style={{ color: cameraHudColors.dockText, fontWeight: "600" }}
                numberOfLines={1}
              >
                {activityLabel} · {durationLabel}
              </ThemedText>
            </View>
            <AppIcon name="chevronDown" size={14} color={cameraHudColors.dockSubtle} />
          </Pressable>

          {/* Unmistakable primary CTA */}
          <Button
            title="Empezar prueba"
            variant={accent === "secondary" ? "secondarySolid" : "primary"}
            size="lg"
            disabled={!canStart}
            onPress={onStart}
          />

          {/* Single subtle privacy line */}
          <View style={styles.privacyRow}>
            <AppIcon name="shield" size={13} color={cameraHudColors.dockSubtle} />
            <ThemedText variant="caption" style={{ color: cameraHudColors.dockSubtle }}>
              Nunca grabamos video ni fotos
            </ThemedText>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: "space-between",
  },
  topSafe: {
    paddingHorizontal: spacing.mdLg,
    paddingTop: spacing.sm,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  profilePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingVertical: 7,
    paddingLeft: 8,
    paddingRight: 14,
    borderRadius: radius.full,
    maxWidth: "70%",
  },
  profileIconBadge: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  centerStage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.mdLg,
  },
  ovalWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  ovalOuterHalo: {
    width: 214,
    height: 274,
    borderRadius: 120,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  ovalInnerRing: {
    width: 198,
    height: 258,
    borderRadius: 112,
    borderWidth: 3,
    borderStyle: "dashed",
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
  },
  statusCheckDot: {
    width: 18,
    height: 18,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  statusIdleDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
  bottomSafe: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.smMd,
  },
  dock: {
    borderRadius: radius.xxl,
    borderCurve: "continuous",
    paddingHorizontal: spacing.mdLg,
    paddingTop: spacing.mdLg,
    paddingBottom: spacing.md,
    gap: spacing.smMd,
  },
  dockTitleBlock: {
    gap: 2,
  },
  alertStrip: {
    paddingHorizontal: spacing.smMd,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderCurve: "continuous",
  },
  optionsTrigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderRadius: radius.full,
  },
  optionsTriggerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  privacyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingTop: 2,
  },
});
