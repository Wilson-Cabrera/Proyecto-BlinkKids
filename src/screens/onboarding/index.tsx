import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  FadeIn,
  FadeInLeft,
  FadeInRight,
  FadeOut,
  FadeOutLeft,
  FadeOutRight,
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { AppIcon } from "@/components/app-icon";
import { Button } from "@/components/button";
import { CompletionBadge } from "@/components/completion-badge";
import {
  ProfileVisualContextFields,
  type ProfileVisualContextValue,
} from "@/components/profile-visual-context";
import { ThemedText } from "@/components/themed-text";
import {
  correctionImpliesGlasses,
  formatDailyScreenHours,
  formatVisionCorrection,
} from "@/core/profile-context";
import { useDatabase } from "@/db";
import { radius, shadows, spacing, type, useBrandColors } from "@/theme";
import { InteractiveBlinkDemo } from "./interactive-blink-demo";
import { OrganicEyeHero } from "./organic-eye-hero";

const MIN_AGE = 8;
const MAX_AGE = 17;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

const DEFAULT_VISUAL_CONTEXT: ProfileVisualContextValue = {
  visionCorrection: "none",
  dailyScreenHours: undefined,
  primaryDevice: undefined,
  eyeSymptoms: [],
  eyeDropsUsage: undefined,
};

export function OnboardingScreen() {
  const brand = useBrandColors();
  const reducedMotion = useReducedMotion();
  const { activeProfile, createAndSelectProfile, completeOnboarding } = useDatabase();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const totalSteps = activeProfile ? 3 : 4;

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [code, setCode] = useState("");
  const [codeFocused, setCodeFocused] = useState(false);
  const [ageYears, setAgeYears] = useState(11);
  const [visualContext, setVisualContext] = useState<ProfileVisualContextValue>(
    DEFAULT_VISUAL_CONTEXT,
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const trimmedCode = code.trim();
  const isHeroStep = step === 0;

  // Connected UI-thread canvas transition: Deep Navy (#091E64) on Step 1 -> calm canvas on Steps 2-4
  const heroPhase = useSharedValue(1);
  const ageNumberScale = useSharedValue(1);

  useEffect(() => {
    heroPhase.set(
      withTiming(isHeroStep ? 1 : 0, {
        duration: reducedMotion ? 150 : 340,
        easing: EASE_OUT,
        reduceMotion: ReduceMotion.System,
      }),
    );
  }, [heroPhase, isHeroStep, reducedMotion]);

  const canvasAnimatedStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      heroPhase.get(),
      [0, 1],
      [brand.canvas, brand.primaryDeep],
    ),
  }));

  const ageNumberStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ageNumberScale.get() }],
  }));

  const triggerAgePulse = useCallback(() => {
    if (reducedMotion) return;
    ageNumberScale.set(
      withSequence(
        withTiming(1.12, { duration: 90, easing: EASE_OUT }),
        withTiming(1, { duration: 140, easing: EASE_OUT }),
      ),
    );
  }, [ageNumberScale, reducedMotion]);

  const goToStep = useCallback(
    (nextStep: number) => {
      const clamped = Math.max(0, Math.min(totalSteps - 1, nextStep));
      if (clamped === step) return;

      if (!activeProfile && step === 2 && clamped > 2 && trimmedCode.length < 2) {
        setError("Escribí un nombre o apodo de al menos 2 caracteres (ej. Sofía o Mateo).");
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        return;
      }

      setError(null);
      setDirection(clamped > step ? 1 : -1);
      setStep(clamped);
      Keyboard.dismiss();
      Haptics.selectionAsync().catch(() => {});
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    },
    [activeProfile, step, totalSteps, trimmedCode.length],
  );

  const handleNext = useCallback(() => {
    goToStep(step + 1);
  }, [goToStep, step]);

  const handleBack = useCallback(() => {
    goToStep(step - 1);
  }, [goToStep, step]);

  const handleFinishWithoutNewProfile = useCallback(async () => {
    Haptics.selectionAsync().catch(() => {});
    await completeOnboarding();
    router.replace("/(tabs)");
  }, [completeOnboarding]);

  const persistNewProfile = useCallback(
    async (includeVisualContext: boolean) => {
      if (trimmedCode.length < 2) {
        setError("Escribí un nombre o apodo de al menos 2 caracteres (ej. Sofía o Mateo).");
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        if (step !== 2) {
          setDirection(-1);
          setStep(2);
        }
        return;
      }

      setError(null);
      setSaving(true);
      try {
        const visionCorrection = includeVisualContext ? visualContext.visionCorrection : "none";
        await createAndSelectProfile({
          code: trimmedCode,
          ageYears,
          visionCorrection,
          wearsGlasses: correctionImpliesGlasses(visionCorrection),
          dailyScreenHours: includeVisualContext ? visualContext.dailyScreenHours : undefined,
          primaryDevice: includeVisualContext ? visualContext.primaryDevice : undefined,
          eyeSymptoms:
            includeVisualContext && visualContext.eyeSymptoms.length > 0
              ? visualContext.eyeSymptoms
              : undefined,
          eyeDropsUsage: includeVisualContext ? visualContext.eyeDropsUsage : undefined,
        });
        await completeOnboarding();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        router.replace("/(tabs)");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "No se pudo crear el perfil.";
        setError(msg);
      } finally {
        setSaving(false);
      }
    },
    [ageYears, completeOnboarding, createAndSelectProfile, step, trimmedCode, visualContext],
  );

  const swipeGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-26, 26])
        .failOffsetY([-18, 18])
        .onEnd((event) => {
          "worklet";
          const swipedLeft = event.translationX < -48 || event.velocityX < -420;
          const swipedRight = event.translationX > 48 || event.velocityX > 420;
          if (swipedLeft) {
            scheduleOnRN(handleNext);
          } else if (swipedRight) {
            scheduleOnRN(handleBack);
          }
        }),
    [handleBack, handleNext],
  );

  const enteringAnim = reducedMotion
    ? FadeIn.duration(180)
    : direction === 1
      ? FadeInRight.duration(240).easing(EASE_OUT)
      : FadeInLeft.duration(240).easing(EASE_OUT);

  const exitingAnim = reducedMotion
    ? FadeOut.duration(140)
    : direction === 1
      ? FadeOutLeft.duration(170).easing(EASE_OUT)
      : FadeOutRight.duration(170).easing(EASE_OUT);

  const previewInitial = trimmedCode.length >= 1 ? trimmedCode.charAt(0).toUpperCase() : "B";
  const displayName = trimmedCode || "Sofía";

  return (
    <Animated.View style={[styles.root, canvasAnimatedStyle]}>
      <StatusBar style={isHeroStep ? "light" : "auto"} />
      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          {/* Minimal 4-segment progress bar + subtle Omitir */}
          <View style={styles.topHeader}>
            <View style={styles.progressRow} accessibilityRole="progressbar">
              {Array.from({ length: totalSteps }).map((_, idx) => (
                <ProgressSegment
                  key={idx}
                  filled={idx <= step}
                  heroDark={isHeroStep}
                  label={`Ir al paso ${idx + 1}`}
                  onPress={() => goToStep(idx)}
                />
              ))}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Omitir bienvenida"
              onPress={handleFinishWithoutNewProfile}
              hitSlop={12}
              style={({ pressed }) => [styles.skipBtn, { opacity: pressed ? 0.55 : 1 }]}
              testID="onboarding-skip"
            >
              <ThemedText
                variant="subhead"
                style={{
                  color: isHeroStep ? brand.onPrimaryHeroSubtle : brand.textSecondary,
                  fontWeight: "600",
                }}
              >
                Omitir
              </ThemedText>
            </Pressable>
          </View>

          <GestureDetector gesture={swipeGesture}>
            <ScrollView
              ref={scrollRef}
              contentContainerStyle={[
                styles.scrollContent,
                step === 3 && styles.scrollContentTopAligned,
              ]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* STEP 1 — Full-canvas Deep Navy organic eye scene */}
              {step === 0 ? (
                <Animated.View
                  key="step-0"
                  entering={enteringAnim}
                  exiting={exitingAnim}
                  style={styles.heroStep}
                >
                  <View style={styles.eyeStage}>
                    <OrganicEyeHero />
                  </View>

                  <View style={styles.heroCopy}>
                    <ThemedText
                      variant="largeTitle"
                      style={{ color: brand.onPrimaryHero }}
                    >
                      Cuidemos su vista frente a las pantallas
                    </ThemedText>
                    <ThemedText
                      variant="body"
                      style={{ color: brand.onPrimaryHeroSubtle }}
                    >
                      Pruebas de 2 minutos en casa para conocer cómo parpadea.
                    </ThemedText>
                  </View>
                </Animated.View>
              ) : null}

              {/* STEP 2 — Interactive blur-to-clear blink demo + calm privacy line */}
              {step === 1 ? (
                <Animated.View
                  key="step-1"
                  entering={enteringAnim}
                  exiting={exitingAnim}
                  style={styles.demoStep}
                >
                  <InteractiveBlinkDemo />

                  <View style={styles.demoCopy}>
                    <ThemedText variant="largeTitle" style={{ color: brand.textPrimary }}>
                      Simple, rápido y guiado
                    </ThemedText>
                    <View style={styles.privacyInlineRow}>
                      <AppIcon name="shield" size={16} color={brand.textSecondary} />
                      <ThemedText variant="subhead" style={{ color: brand.textSecondary, flex: 1 }}>
                        Sin cuentas · Nunca grabamos video ni fotos
                      </ThemedText>
                    </View>
                  </View>
                </Animated.View>
              ) : null}

              {/* STEP 3 — Conversational first profile OR active profile ready */}
              {step === 2 ? (
                <Animated.View
                  key="step-2"
                  entering={enteringAnim}
                  exiting={exitingAnim}
                  style={styles.profileStep}
                >
                  {activeProfile ? (
                    <View
                      style={[
                        styles.readyCard,
                        { backgroundColor: brand.surface, boxShadow: shadows.card },
                      ]}
                    >
                      <CompletionBadge accent={brand.primary} accentSoft={brand.primarySoft} />
                      <View style={styles.readyCopy}>
                        <ThemedText
                          variant="largeTitle"
                          style={{ color: brand.textPrimary, textAlign: "center" }}
                        >
                          ¡Todo listo, {activeProfile.code}!
                        </ThemedText>
                        <ThemedText
                          variant="subhead"
                          style={{ color: brand.textSecondary, textAlign: "center" }}
                        >
                          Tu perfil ya está guardado en este teléfono. Podés sumar otros perfiles o
                          editar hábitos cuando quieras.
                        </ThemedText>
                      </View>
                      <View
                        style={[
                          styles.liveAvatarPill,
                          { backgroundColor: brand.surfaceMuted },
                        ]}
                      >
                        <View style={[styles.avatarCircle, { backgroundColor: brand.primary }]}>
                          <ThemedText
                            variant="headline"
                            style={{ color: brand.onPrimary, fontWeight: "700" }}
                          >
                            {activeProfile.code.charAt(0).toUpperCase()}
                          </ThemedText>
                        </View>
                        <ThemedText
                          variant="subhead"
                          style={{ color: brand.textPrimary, fontWeight: "600" }}
                        >
                          {[
                            activeProfile.code,
                            `${activeProfile.ageYears} años`,
                            formatVisionCorrection(
                              activeProfile.visionCorrection,
                              activeProfile.wearsGlasses,
                              true,
                            ),
                            formatDailyScreenHours(activeProfile.dailyScreenHours, true),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </ThemedText>
                      </View>
                    </View>
                  ) : (
                    <>
                      {/* Live avatar pill connecting the profile identity */}
                      <View style={styles.profileHeader}>
                        <View
                          style={[
                            styles.liveAvatarPill,
                            { backgroundColor: brand.surfaceMuted },
                          ]}
                        >
                          <View style={[styles.avatarCircle, { backgroundColor: brand.primary }]}>
                            <ThemedText
                              variant="headline"
                              style={{ color: brand.onPrimary, fontWeight: "700" }}
                            >
                              {previewInitial}
                            </ThemedText>
                          </View>
                          <ThemedText
                            variant="subhead"
                            style={[
                              styles.tabularText,
                              { color: brand.textPrimary, fontWeight: "600" },
                            ]}
                          >
                            {trimmedCode || "Tu perfil"} · {ageYears} años
                          </ThemedText>
                        </View>

                        <ThemedText variant="largeTitle" style={{ color: brand.textPrimary }}>
                          ¿Quién va a usar Blink Kids?
                        </ThemedText>
                        <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
                          Solo un nombre o apodo. Queda guardado en este teléfono.
                        </ThemedText>
                      </View>

                      <View style={styles.fieldsStack}>
                        <View style={styles.field}>
                          <ThemedText
                            variant="subhead"
                            style={{ color: brand.textPrimary, fontWeight: "600" }}
                          >
                            Nombre o apodo
                          </ThemedText>
                          <TextInput
                            value={code}
                            onChangeText={(text) => {
                              setCode(text);
                              if (error) setError(null);
                            }}
                            onFocus={() => setCodeFocused(true)}
                            onBlur={() => setCodeFocused(false)}
                            placeholder="Ej. Sofía"
                            placeholderTextColor={brand.textSecondary}
                            autoCapitalize="words"
                            autoCorrect={false}
                            maxLength={40}
                            clearButtonMode="while-editing"
                            returnKeyType="done"
                            style={[
                              type.body,
                              styles.softInput,
                              {
                                backgroundColor: brand.surface,
                                borderColor: error
                                  ? brand.danger
                                  : codeFocused
                                    ? brand.primary
                                    : "transparent",
                                color: brand.textPrimary,
                                boxShadow: shadows.card,
                              },
                            ]}
                            testID="onboarding-profile-code"
                          />
                        </View>

                        <View style={styles.field}>
                          <ThemedText
                            variant="subhead"
                            style={{ color: brand.textPrimary, fontWeight: "600" }}
                          >
                            Edad (8 a 17 años)
                          </ThemedText>
                          <View
                            style={[
                              styles.ageStepperPill,
                              { backgroundColor: brand.surface, boxShadow: shadows.card },
                            ]}
                          >
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Reducir edad"
                              accessibilityState={{ disabled: ageYears <= MIN_AGE }}
                              disabled={ageYears <= MIN_AGE}
                              onPress={() => {
                                Haptics.selectionAsync().catch(() => {});
                                triggerAgePulse();
                                setAgeYears((prev) => Math.max(MIN_AGE, prev - 1));
                              }}
                              style={({ pressed }) => [
                                styles.roundStepperBtn,
                                {
                                  backgroundColor: brand.surfaceMuted,
                                  opacity: ageYears <= MIN_AGE ? 0.35 : pressed ? 0.72 : 1,
                                  transform: [{ scale: pressed ? 0.94 : 1 }],
                                },
                              ]}
                            >
                              <ThemedText variant="title" style={{ color: brand.textPrimary }}>
                                −
                              </ThemedText>
                            </Pressable>

                            <Animated.View style={ageNumberStyle}>
                              <ThemedText
                                variant="title"
                                style={[styles.tabularText, { color: brand.textPrimary }]}
                              >
                                {ageYears} años
                              </ThemedText>
                            </Animated.View>

                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Aumentar edad"
                              accessibilityState={{ disabled: ageYears >= MAX_AGE }}
                              disabled={ageYears >= MAX_AGE}
                              onPress={() => {
                                Haptics.selectionAsync().catch(() => {});
                                triggerAgePulse();
                                setAgeYears((prev) => Math.min(MAX_AGE, prev + 1));
                              }}
                              style={({ pressed }) => [
                                styles.roundStepperBtn,
                                {
                                  backgroundColor: brand.surfaceMuted,
                                  opacity: ageYears >= MAX_AGE ? 0.35 : pressed ? 0.72 : 1,
                                  transform: [{ scale: pressed ? 0.94 : 1 }],
                                },
                              ]}
                            >
                              <ThemedText variant="title" style={{ color: brand.textPrimary }}>
                                +
                              </ThemedText>
                            </Pressable>
                          </View>
                        </View>

                        {error ? (
                          <View style={[styles.errorBox, { backgroundColor: brand.dangerSoft }]}>
                            <ThemedText variant="caption" style={{ color: brand.danger }}>
                              {error}
                            </ThemedText>
                          </View>
                        ) : null}
                      </View>
                    </>
                  )}
                </Animated.View>
              ) : null}

              {/* STEP 4 — Open-canvas 1-tap visual habits */}
              {!activeProfile && step === 3 ? (
                <Animated.View
                  key="step-3"
                  entering={enteringAnim}
                  exiting={exitingAnim}
                  style={styles.habitsStep}
                >
                  <View style={styles.habitsHeader}>
                    <ThemedText variant="title" style={{ color: brand.textPrimary, fontSize: 26, lineHeight: 32 }}>
                      Contanos un poco sobre {displayName}
                    </ThemedText>
                    <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
                      Preguntas de un toque para enriquecer el informe del oftalmólogo.
                    </ThemedText>
                  </View>

                  <ProfileVisualContextFields
                    value={visualContext}
                    onChange={setVisualContext}
                    openLayout
                  />

                  {error ? (
                    <View style={[styles.errorBox, { backgroundColor: brand.dangerSoft }]}>
                      <ThemedText variant="caption" style={{ color: brand.danger }}>
                        {error}
                      </ThemedText>
                    </View>
                  ) : null}
                </Animated.View>
              ) : null}
            </ScrollView>
          </GestureDetector>

          {/* Anchored bottom CTA bar */}
          <View style={styles.footer}>
            {step < totalSteps - 1 ? (
              <Button
                title={step === 0 ? "Empezar" : "Continuar"}
                variant="primary"
                size="lg"
                onPress={handleNext}
                testID="onboarding-next"
              />
            ) : activeProfile ? (
              <Button
                title="Ir al Inicio"
                variant="primary"
                size="lg"
                onPress={handleFinishWithoutNewProfile}
                testID="onboarding-go-home"
              />
            ) : (
              <View style={styles.footerStack}>
                <Button
                  title="Crear perfil y empezar"
                  variant="primary"
                  size="lg"
                  loading={saving}
                  onPress={() => persistNewProfile(true)}
                  testID="onboarding-create-profile"
                />
                <Pressable
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={() => persistNewProfile(false)}
                  style={({ pressed }) => [
                    styles.laterLink,
                    { opacity: saving ? 0.4 : pressed ? 0.6 : 1 },
                  ]}
                >
                  <ThemedText
                    variant="subhead"
                    style={{ color: brand.textSecondary, fontWeight: "600" }}
                  >
                    Completar después
                  </ThemedText>
                </Pressable>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Animated.View>
  );
}

/**
 * Slim UI-thread progress segment that shifts smoothly from Cyan (on Step 1 Deep Navy)
 * to Electric Blue (on Steps 2–4 light canvas).
 */
function ProgressSegment({
  filled,
  heroDark,
  label,
  onPress,
}: {
  filled: boolean;
  heroDark: boolean;
  label: string;
  onPress: () => void;
}) {
  const brand = useBrandColors();
  const progress = useSharedValue(filled ? 1 : 0);

  useEffect(() => {
    progress.set(
      withTiming(filled ? 1 : 0, {
        duration: 240,
        easing: EASE_OUT,
        reduceMotion: ReduceMotion.System,
      }),
    );
  }, [filled, progress]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${progress.get() * 100}%`,
  }));

  const trackColor = heroDark ? "rgba(184, 195, 255, 0.24)" : brand.border;
  const fillColor = heroDark ? brand.accentCyan : brand.primary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={10}
      style={styles.progressHitArea}
    >
      <View style={[styles.progressTrack, { backgroundColor: trackColor }]}>
        <Animated.View
          pointerEvents="none"
          style={[styles.progressFill, { backgroundColor: fillColor }, fillStyle]}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.mdLg,
    paddingTop: spacing.smMd,
    paddingBottom: spacing.sm,
  },
  progressRow: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
  },
  progressHitArea: {
    flex: 1,
    paddingVertical: spacing.xs,
  },
  progressTrack: {
    height: 5,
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
  skipBtn: {
    minHeight: 32,
    justifyContent: "center",
    paddingHorizontal: spacing.xs,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.mdLg,
    paddingVertical: spacing.md,
  },
  scrollContentTopAligned: {
    justifyContent: "flex-start",
    paddingTop: spacing.sm,
  },
  heroStep: {
    flex: 1,
    justifyContent: "space-between",
    gap: spacing.xl,
  },
  eyeStage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 260,
  },
  heroCopy: {
    gap: spacing.smMd,
    paddingBottom: spacing.sm,
  },
  demoStep: {
    gap: spacing.xl,
  },
  demoCopy: {
    gap: spacing.sm,
  },
  privacyInlineRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  profileStep: {
    gap: spacing.xl,
  },
  profileHeader: {
    gap: spacing.smMd,
  },
  liveAvatarPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.smMd,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: spacing.md,
    borderRadius: radius.full,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  fieldsStack: {
    gap: spacing.lg,
  },
  field: {
    gap: spacing.sm,
  },
  softInput: {
    minHeight: 54,
    paddingHorizontal: spacing.mdLg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1.5,
  },
  ageStepperPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.smMd,
    borderRadius: radius.xl,
    borderCurve: "continuous",
  },
  roundStepperBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  habitsStep: {
    gap: spacing.lg,
    paddingBottom: spacing.md,
  },
  habitsHeader: {
    gap: spacing.xs,
  },
  readyCard: {
    padding: spacing.xl,
    borderRadius: radius.xxl,
    borderCurve: "continuous",
    alignItems: "center",
    gap: spacing.lg,
  },
  readyCopy: {
    alignItems: "center",
    gap: spacing.sm,
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  errorBox: {
    padding: spacing.smMd,
    borderRadius: radius.md,
    borderCurve: "continuous",
  },
  footer: {
    paddingHorizontal: spacing.mdLg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.mdLg,
  },
  footerStack: {
    gap: spacing.sm,
    alignItems: "stretch",
  },
  laterLink: {
    alignSelf: "center",
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    minHeight: 36,
    justifyContent: "center",
  },
});
