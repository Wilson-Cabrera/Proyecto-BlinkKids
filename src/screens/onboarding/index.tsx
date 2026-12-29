import * as Haptics from "expo-haptics";
import { router } from "expo-router";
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
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { AppIcon, type AppIconName } from "@/components/app-icon";
import { BlinkEyeMark } from "@/components/brand-logo";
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

  const goToStep = useCallback(
    (nextStep: number) => {
      const clamped = Math.max(0, Math.min(totalSteps - 1, nextStep));
      if (clamped === step) return;

      // Require a valid short name before advancing from basic profile step to visual context step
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
        .activeOffsetX([-24, 24])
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

  const previewInitials = trimmedCode.length >= 2 ? trimmedCode.slice(0, 2).toUpperCase() : "BK";
  const previewSubtitleParts = [
    `${ageYears} años`,
    formatVisionCorrection(visualContext.visionCorrection, false, true),
    formatDailyScreenHours(visualContext.dailyScreenHours, true),
  ].filter(Boolean);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: brand.canvas }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {/* Top brand bar + animated step progress */}
        <View style={styles.headerChrome}>
          <View style={styles.topRow}>
            <View style={styles.stepLabelGroup}>
              <BlinkEyeMark size={26} />
              <ThemedText variant="eyebrow" style={{ color: brand.textSecondary }}>
                Paso {step + 1} de {totalSteps}
              </ThemedText>
            </View>

            {step < totalSteps - 1 ? (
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
                  style={{ color: brand.textSecondary, fontWeight: "600" }}
                >
                  Omitir
                </ThemedText>
              </Pressable>
            ) : (
              <View style={styles.skipSpacer} />
            )}
          </View>

          <View style={styles.progressRow} accessibilityRole="progressbar">
            {Array.from({ length: totalSteps }).map((_, idx) => (
              <ProgressSegment
                key={idx}
                filled={idx <= step}
                label={`Ir al paso ${idx + 1}`}
                onPress={() => goToStep(idx)}
              />
            ))}
          </View>
        </View>

        <GestureDetector gesture={swipeGesture}>
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {step === 0 ? (
              <Animated.View
                key="step-0"
                entering={enteringAnim}
                exiting={exitingAnim}
                style={styles.stepBody}
              >
                {/* Signature Deep Teal Optical Hero matching Home identity */}
                <View
                  style={[
                    styles.heroCard,
                    {
                      backgroundColor: brand.primaryHero,
                      boxShadow: shadows.raised,
                    },
                  ]}
                >
                  <View pointerEvents="none" style={styles.heroRingsBackdrop}>
                    <View
                      style={[styles.heroRingOuter, { borderColor: brand.primaryHeroTint }]}
                    />
                    <View
                      style={[styles.heroRingInner, { borderColor: brand.primaryHeroTint }]}
                    />
                  </View>

                  <View
                    style={[
                      styles.heroMarkHalo,
                      {
                        backgroundColor: brand.primaryHeroTint,
                        borderColor: brand.primaryHeroTint,
                      },
                    ]}
                  >
                    <BlinkEyeMark size={74} animated tone="onHero" />
                  </View>

                  <View style={[styles.heroBadge, { backgroundColor: brand.primaryHeroTint }]}>
                    <ThemedText variant="eyebrow" style={{ color: brand.onPrimaryHero }}>
                      Blink Kids · En casa · 8 a 17 años
                    </ThemedText>
                  </View>

                  <View style={styles.heroCopy}>
                    <ThemedText
                      variant="largeTitle"
                      style={{ color: brand.onPrimaryHero, textAlign: "center" }}
                    >
                      Cuidá su vista frente a las pantallas
                    </ThemedText>
                    <ThemedText
                      variant="subhead"
                      style={{ color: brand.onPrimaryHeroSubtle, textAlign: "center" }}
                    >
                      Evaluaciones breves y cómodas para conocer cómo parpadea y qué tan estable se
                      mantiene su visión en el día a día.
                    </ThemedText>
                  </View>
                </View>

                {/* Grouped preview of the 2 core evaluations */}
                <View style={styles.sectionBlock}>
                  <ThemedText variant="eyebrow" style={{ color: brand.textSecondary }}>
                    Qué van a poder evaluar
                  </ThemedText>

                  <View
                    style={[
                      styles.groupedList,
                      {
                        backgroundColor: brand.surface,
                        borderColor: brand.border,
                        boxShadow: shadows.card,
                      },
                    ]}
                  >
                    <GroupedFeatureRow
                      icon="eye"
                      tint={brand.primary}
                      tintBg={brand.primarySoft}
                      title="Análisis del Parpadeo"
                      subtitle="Ritmo, duración y parpadeos completos con la cámara frontal."
                      badge="2 min"
                    />
                    <View style={[styles.hairline, { backgroundColor: brand.border }]} />
                    <GroupedFeatureRow
                      icon="target"
                      tint={brand.secondary}
                      tintBg={brand.secondarySoft}
                      title="Visual Stability Test"
                      subtitle="Medí visión borrosa y recuperación al parpadear en vivo."
                      badge="2 min"
                    />
                  </View>
                </View>

                <View style={styles.inlineFootnote}>
                  <AppIcon name="check" size={14} color={brand.primary} />
                  <ThemedText variant="caption" style={{ color: brand.textSecondary, flex: 1 }}>
                    Pensado para usar en casa junto a un adulto y llevar el informe PDF al
                    oftalmólogo.
                  </ThemedText>
                </View>
              </Animated.View>
            ) : null}

            {step === 1 ? (
              <Animated.View
                key="step-1"
                entering={enteringAnim}
                exiting={exitingAnim}
                style={styles.stepBody}
              >
                {/* Privacy Hero Stage */}
                <View
                  style={[
                    styles.privacyStage,
                    {
                      backgroundColor: brand.surface,
                      borderColor: brand.border,
                      boxShadow: shadows.card,
                    },
                  ]}
                >
                  <View pointerEvents="none" style={styles.privacyRingsBackdrop}>
                    <View
                      style={[styles.privacyRingOuter, { borderColor: brand.primarySoft }]}
                    />
                    <View
                      style={[styles.privacyRingInner, { borderColor: brand.primarySoft }]}
                    />
                  </View>

                  <View
                    style={[
                      styles.shieldEmblemOuter,
                      { backgroundColor: brand.primarySoft, borderColor: brand.primary },
                    ]}
                  >
                    <AppIcon name="shield" size={38} color={brand.primary} />
                  </View>

                  <View style={[styles.trustPill, { backgroundColor: brand.successSoft }]}>
                    <View style={[styles.trustDot, { backgroundColor: brand.success }]} />
                    <ThemedText variant="eyebrow" style={{ color: brand.success }}>
                      Sin cuentas · Cero grabación · 100% local
                    </ThemedText>
                  </View>

                  <View style={styles.privacyCopy}>
                    <ThemedText
                      variant="largeTitle"
                      style={{ color: brand.textPrimary, textAlign: "center" }}
                    >
                      Simple, guiado y privado
                    </ThemedText>
                    <ThemedText
                      variant="subhead"
                      style={{ color: brand.textSecondary, textAlign: "center" }}
                    >
                      No necesitás crear una cuenta ni subir datos a internet. La cámara solo mide
                      el cierre de los párpados en tiempo real y descarta cada imagen al instante.
                    </ThemedText>
                  </View>
                </View>

                {/* 3-step visual walkthrough of a home session */}
                <View style={styles.sectionBlock}>
                  <ThemedText variant="eyebrow" style={{ color: brand.textSecondary }}>
                    Cómo funciona en casa
                  </ThemedText>

                  <View
                    style={[
                      styles.groupedList,
                      {
                        backgroundColor: brand.surface,
                        borderColor: brand.border,
                        boxShadow: shadows.card,
                      },
                    ]}
                  >
                    <NumberedStepRow
                      number="1"
                      tint={brand.primary}
                      tintBg={brand.primarySoft}
                      title="Ubicá el rostro en 10 segundos"
                      subtitle="Una guía rápida verifica la luz y calibra los párpados antes de empezar."
                    />
                    <View style={[styles.hairline, { backgroundColor: brand.border }]} />
                    <NumberedStepRow
                      number="2"
                      tint={brand.secondary}
                      tintBg={brand.secondarySoft}
                      title="Hacé la actividad durante 2 minutos"
                      subtitle="El chico mira un estímulo cómodo y natural mientras la app analiza en silencio."
                    />
                    <View style={[styles.hairline, { backgroundColor: brand.border }]} />
                    <NumberedStepRow
                      number="3"
                      tint={brand.success}
                      tintBg={brand.successSoft}
                      title="Revisá el resultado y compartilo"
                      subtitle="Todo queda en este teléfono; si querés, generás un PDF listo para el oftalmólogo."
                    />
                  </View>
                </View>
              </Animated.View>
            ) : null}

            {step === 2 ? (
              <Animated.View
                key="step-2"
                entering={enteringAnim}
                exiting={exitingAnim}
                style={styles.stepBody}
              >
                {activeProfile ? (
                  <View
                    style={[
                      styles.readyCard,
                      {
                        backgroundColor: brand.surface,
                        borderColor: brand.border,
                        boxShadow: shadows.raised,
                      },
                    ]}
                  >
                    <CompletionBadge accent={brand.success} accentSoft={brand.successSoft} />

                    <View style={styles.privacyCopy}>
                      <ThemedText variant="eyebrow" style={{ color: brand.success }}>
                        Perfil activo listo
                      </ThemedText>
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
                        Ya tenés un perfil configurado en este teléfono. Podés editar sus datos o
                        sumar otros perfiles cuando quieras desde Inicio o Ajustes.
                      </ThemedText>
                    </View>

                    <View
                      style={[
                        styles.livePreviewStrip,
                        { backgroundColor: brand.surfaceMuted, borderColor: brand.border },
                      ]}
                    >
                      <View style={[styles.previewAvatar, { backgroundColor: brand.primary }]}>
                        <ThemedText
                          variant="subhead"
                          style={{ color: brand.onPrimary, fontWeight: "700" }}
                        >
                          {activeProfile.code.slice(0, 2).toUpperCase()}
                        </ThemedText>
                      </View>
                      <View style={styles.previewInfo}>
                        <ThemedText
                          variant="headline"
                          style={{ color: brand.textPrimary }}
                          numberOfLines={1}
                        >
                          {activeProfile.code}
                        </ThemedText>
                        <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                          {[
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
                  </View>
                ) : (
                  <>
                    <View style={styles.textBlock}>
                      <ThemedText variant="eyebrow" style={{ color: brand.primary }}>
                        Primer perfil
                      </ThemedText>
                      <ThemedText variant="largeTitle" style={{ color: brand.textPrimary }}>
                        ¿Quién va a usar Blink Kids?
                      </ThemedText>
                      <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
                        Creá un perfil en este teléfono para guardar sus mediciones. Después podés
                        sumar más perfiles si lo usan hermanos.
                      </ThemedText>
                    </View>

                    {/* Live interactive preview strip */}
                    <View
                      style={[
                        styles.livePreviewStrip,
                        { backgroundColor: brand.surfaceMuted, borderColor: brand.border },
                      ]}
                    >
                      <View style={[styles.previewAvatar, { backgroundColor: brand.primary }]}>
                        <ThemedText
                          variant="subhead"
                          style={{ color: brand.onPrimary, fontWeight: "700" }}
                        >
                          {previewInitials}
                        </ThemedText>
                      </View>
                      <View style={styles.previewInfo}>
                        <ThemedText
                          variant="headline"
                          style={{
                            color: trimmedCode ? brand.textPrimary : brand.textSecondary,
                          }}
                          numberOfLines={1}
                        >
                          {trimmedCode || "Nombre o apodo"}
                        </ThemedText>
                        <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                          {ageYears} años · {ageYears <= 12 ? "Grupo 8–12 años" : "Grupo 13–17 años"}
                        </ThemedText>
                      </View>
                      <View style={[styles.localPill, { backgroundColor: brand.surface }]}>
                        <ThemedText
                          variant="caption"
                          style={{ color: brand.primary, fontWeight: "700" }}
                        >
                          Solo local
                        </ThemedText>
                      </View>
                    </View>

                    {/* Basic profile card */}
                    <View
                      style={[
                        styles.formCard,
                        {
                          backgroundColor: brand.surface,
                          borderColor: brand.border,
                          boxShadow: shadows.card,
                        },
                      ]}
                    >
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
                          placeholder="Ej. Sofía o Mateo"
                          placeholderTextColor={brand.textSecondary}
                          autoCapitalize="words"
                          autoCorrect={false}
                          maxLength={40}
                          clearButtonMode="while-editing"
                          returnKeyType="done"
                          style={[
                            type.body,
                            styles.input,
                            {
                              backgroundColor: brand.canvas,
                              borderColor: error
                                ? brand.danger
                                : codeFocused
                                  ? brand.primary
                                  : brand.border,
                              color: brand.textPrimary,
                            },
                          ]}
                          testID="onboarding-profile-code"
                        />
                        <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                          No hace falta apellido; se guarda únicamente en este dispositivo.
                        </ThemedText>
                      </View>

                      <View style={[styles.formDivider, { backgroundColor: brand.border }]} />

                      <View style={styles.field}>
                        <View style={styles.fieldLabelRow}>
                          <ThemedText
                            variant="subhead"
                            style={{ color: brand.textPrimary, fontWeight: "600" }}
                          >
                            Edad
                          </ThemedText>
                          <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                            De {MIN_AGE} a {MAX_AGE} años
                          </ThemedText>
                        </View>

                        <View style={styles.ageRow}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Reducir edad"
                            accessibilityState={{ disabled: ageYears <= MIN_AGE }}
                            disabled={ageYears <= MIN_AGE}
                            onPress={() => {
                              Haptics.selectionAsync().catch(() => {});
                              setAgeYears((prev) => Math.max(MIN_AGE, prev - 1));
                            }}
                            style={({ pressed }) => [
                              styles.stepperBtn,
                              {
                                backgroundColor: brand.canvas,
                                borderColor: brand.border,
                                opacity: ageYears <= MIN_AGE ? 0.4 : pressed ? 0.72 : 1,
                              },
                            ]}
                          >
                            <ThemedText variant="title" style={{ color: brand.textPrimary }}>
                              −
                            </ThemedText>
                          </Pressable>

                          <View
                            style={[
                              styles.ageReadout,
                              { backgroundColor: brand.primarySoft, borderColor: brand.border },
                            ]}
                          >
                            <ThemedText
                              variant="title"
                              style={[styles.tabularText, { color: brand.primary }]}
                            >
                              {ageYears} años
                            </ThemedText>
                          </View>

                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Aumentar edad"
                            accessibilityState={{ disabled: ageYears >= MAX_AGE }}
                            disabled={ageYears >= MAX_AGE}
                            onPress={() => {
                              Haptics.selectionAsync().catch(() => {});
                              setAgeYears((prev) => Math.min(MAX_AGE, prev + 1));
                            }}
                            style={({ pressed }) => [
                              styles.stepperBtn,
                              {
                                backgroundColor: brand.canvas,
                                borderColor: brand.border,
                                opacity: ageYears >= MAX_AGE ? 0.4 : pressed ? 0.72 : 1,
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

            {!activeProfile && step === 3 ? (
              <Animated.View
                key="step-3"
                entering={enteringAnim}
                exiting={exitingAnim}
                style={styles.stepBody}
              >
                <View style={styles.textBlock}>
                  <ThemedText variant="eyebrow" style={{ color: brand.primary }}>
                    Último paso · Hábitos visuales
                  </ThemedText>
                  <ThemedText variant="largeTitle" style={{ color: brand.textPrimary }}>
                    Contanos un poco sobre {trimmedCode || "su vista"}
                  </ThemedText>
                  <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
                    Son preguntas de un toque que ayudan a interpretar mejor los resultados y
                    enriquecen el informe para el oftalmólogo.
                  </ThemedText>
                </View>

                <View
                  style={[
                    styles.livePreviewStrip,
                    { backgroundColor: brand.surfaceMuted, borderColor: brand.border },
                  ]}
                >
                  <View style={[styles.previewAvatar, { backgroundColor: brand.primary }]}>
                    <ThemedText
                      variant="subhead"
                      style={{ color: brand.onPrimary, fontWeight: "700" }}
                    >
                      {previewInitials}
                    </ThemedText>
                  </View>
                  <View style={styles.previewInfo}>
                    <ThemedText
                      variant="headline"
                      style={{ color: brand.textPrimary }}
                      numberOfLines={1}
                    >
                      {trimmedCode}
                    </ThemedText>
                    <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                      {previewSubtitleParts.join(" · ")}
                    </ThemedText>
                  </View>
                </View>

                <View
                  style={[
                    styles.formCard,
                    {
                      backgroundColor: brand.surface,
                      borderColor: brand.border,
                      boxShadow: shadows.card,
                    },
                  ]}
                >
                  <ProfileVisualContextFields
                    value={visualContext}
                    onChange={setVisualContext}
                    embedded
                  />

                  {error ? (
                    <View style={[styles.errorBox, { backgroundColor: brand.dangerSoft }]}>
                      <ThemedText variant="caption" style={{ color: brand.danger }}>
                        {error}
                      </ThemedText>
                    </View>
                  ) : null}
                </View>
              </Animated.View>
            ) : null}
          </ScrollView>
        </GestureDetector>

        {/* Bottom action bar */}
        <View style={[styles.footer, { borderTopColor: brand.border }]}>
          {step < totalSteps - 1 ? (
            <View style={styles.footerRow}>
              {step > 0 ? (
                <Button title="Atrás" variant="ghost" onPress={handleBack} style={styles.backBtn} />
              ) : null}
              <Button
                title={step === 0 ? "Empezar" : "Continuar"}
                variant="primary"
                size="lg"
                onPress={handleNext}
                style={styles.flex}
                testID="onboarding-next"
              />
            </View>
          ) : activeProfile ? (
            <View style={styles.footerRow}>
              <Button title="Atrás" variant="ghost" onPress={handleBack} style={styles.backBtn} />
              <Button
                title="Ir al Inicio"
                variant="primary"
                size="lg"
                onPress={handleFinishWithoutNewProfile}
                style={styles.flex}
                testID="onboarding-go-home"
              />
            </View>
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
              <View style={styles.footerSecondaryRow}>
                <Button title="Atrás" variant="ghost" size="sm" onPress={handleBack} />
                <Button
                  title="Completar después"
                  variant="ghost"
                  size="sm"
                  disabled={saving}
                  onPress={() => persistNewProfile(false)}
                />
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/**
 * Animated progress segment with an absolutely positioned childless fill bar
 * so width transitions stay off the Yoga layout pass on the UI thread.
 */
function ProgressSegment({
  filled,
  label,
  onPress,
}: {
  filled: boolean;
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

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={10}
      style={styles.progressHitArea}
    >
      <View style={[styles.progressTrack, { backgroundColor: brand.border }]}>
        <Animated.View
          pointerEvents="none"
          style={[styles.progressFill, { backgroundColor: brand.primary }, fillStyle]}
        />
      </View>
    </Pressable>
  );
}

function GroupedFeatureRow({
  icon,
  tint,
  tintBg,
  title,
  subtitle,
  badge,
}: {
  icon: AppIconName;
  tint: string;
  tintBg: string;
  title: string;
  subtitle: string;
  badge?: string;
}) {
  const brand = useBrandColors();
  return (
    <View style={styles.featureRow}>
      <View style={[styles.featureIcon, { backgroundColor: tintBg }]}>
        <AppIcon name={icon} size={20} color={tint} />
      </View>
      <View style={styles.featureText}>
        <View style={styles.featureTitleRow}>
          <ThemedText variant="headline" style={[styles.flex, { color: brand.textPrimary }]}>
            {title}
          </ThemedText>
          {badge ? (
            <View style={[styles.durationPill, { backgroundColor: brand.surfaceMuted }]}>
              <ThemedText
                variant="caption"
                style={{ color: brand.textSecondary, fontWeight: "700" }}
              >
                {badge}
              </ThemedText>
            </View>
          ) : null}
        </View>
        <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
          {subtitle}
        </ThemedText>
      </View>
    </View>
  );
}

function NumberedStepRow({
  number,
  tint,
  tintBg,
  title,
  subtitle,
}: {
  number: string;
  tint: string;
  tintBg: string;
  title: string;
  subtitle: string;
}) {
  const brand = useBrandColors();
  return (
    <View style={styles.featureRow}>
      <View style={[styles.stepNumberBadge, { backgroundColor: tintBg }]}>
        <ThemedText variant="headline" style={{ color: tint, fontWeight: "800" }}>
          {number}
        </ThemedText>
      </View>
      <View style={styles.featureText}>
        <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
          {title}
        </ThemedText>
        <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
          {subtitle}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  headerChrome: {
    paddingHorizontal: spacing.mdLg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.smMd,
    gap: spacing.smMd,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 32,
  },
  stepLabelGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  skipBtn: {
    minHeight: 32,
    justifyContent: "center",
    paddingHorizontal: spacing.xs,
  },
  skipSpacer: {
    width: 48,
  },
  progressRow: {
    flexDirection: "row",
    gap: spacing.sm,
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
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.mdLg,
    paddingVertical: spacing.smMd,
  },
  stepBody: {
    gap: spacing.mdLg,
  },
  heroCard: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    alignItems: "center",
    gap: spacing.md,
    overflow: "hidden",
    position: "relative",
  },
  heroRingsBackdrop: {
    position: "absolute",
    top: -54,
    width: 240,
    height: 240,
    alignItems: "center",
    justifyContent: "center",
  },
  heroRingOuter: {
    width: 228,
    height: 150,
    borderRadius: radius.full,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  heroRingInner: {
    position: "absolute",
    width: 156,
    height: 104,
    borderRadius: radius.full,
    borderWidth: 1.5,
  },
  heroMarkHalo: {
    width: 98,
    height: 98,
    borderRadius: 30,
    borderCurve: "continuous",
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  heroBadge: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
  },
  heroCopy: {
    alignItems: "center",
    gap: spacing.sm,
  },
  sectionBlock: {
    gap: spacing.sm,
  },
  groupedList: {
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    overflow: "hidden",
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: spacing.smMd,
  },
  featureIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumberBadge: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  featureText: {
    flex: 1,
    gap: 2,
  },
  featureTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  durationPill: {
    paddingVertical: 2,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.full,
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: spacing.md,
  },
  formDivider: {
    height: StyleSheet.hairlineWidth,
  },
  inlineFootnote: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  privacyStage: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    gap: spacing.md,
    overflow: "hidden",
    position: "relative",
  },
  privacyRingsBackdrop: {
    position: "absolute",
    top: -42,
    width: 210,
    height: 210,
    alignItems: "center",
    justifyContent: "center",
  },
  privacyRingOuter: {
    width: 196,
    height: 196,
    borderRadius: radius.full,
    borderWidth: 1.5,
  },
  privacyRingInner: {
    position: "absolute",
    width: 136,
    height: 136,
    borderRadius: radius.full,
    borderWidth: 1.5,
  },
  shieldEmblemOuter: {
    width: 78,
    height: 78,
    borderRadius: 24,
    borderCurve: "continuous",
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  trustPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
  },
  trustDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
  },
  privacyCopy: {
    alignItems: "center",
    gap: spacing.sm,
  },
  readyCard: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    gap: spacing.mdLg,
  },
  textBlock: {
    gap: spacing.xs,
  },
  livePreviewStrip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    gap: spacing.smMd,
    paddingVertical: spacing.smMd,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
  },
  previewAvatar: {
    width: 42,
    height: 42,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  previewInfo: {
    flex: 1,
    gap: 2,
  },
  localPill: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
  },
  formCard: {
    padding: spacing.mdLg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.md,
  },
  field: {
    gap: spacing.sm,
  },
  fieldLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  input: {
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1.5,
  },
  ageRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.smMd,
  },
  stepperBtn: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  ageReadout: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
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
    paddingTop: spacing.smMd,
    paddingBottom: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.smMd,
  },
  backBtn: {
    minWidth: 96,
  },
  footerStack: {
    gap: spacing.sm,
  },
  footerSecondaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
});
