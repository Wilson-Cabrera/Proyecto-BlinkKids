import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useCallback, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeInRight, FadeOutLeft, useReducedMotion } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppIcon, type AppIconName } from "@/components/app-icon";
import { BlinkEyeMark } from "@/components/brand-logo";
import { Button } from "@/components/button";
import { ThemedText } from "@/components/themed-text";
import { useDatabase } from "@/db";
import { radius, shadows, spacing, useBrandColors } from "@/theme";

const TOTAL_STEPS = 3;

export function OnboardingScreen() {
  const brand = useBrandColors();
  const reducedMotion = useReducedMotion();
  const { activeProfile, createAndSelectProfile, completeOnboarding } = useDatabase();

  const [step, setStep] = useState(0);
  const [code, setCode] = useState("");
  const [ageYears, setAgeYears] = useState(11);
  const [wearsGlasses, setWearsGlasses] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleFinishWithoutNewProfile = useCallback(async () => {
    Haptics.selectionAsync().catch(() => {});
    await completeOnboarding();
    router.replace("/(tabs)");
  }, [completeOnboarding]);

  const handleNext = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    setStep((prev) => Math.min(TOTAL_STEPS - 1, prev + 1));
  }, []);

  const handleBack = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    setStep((prev) => Math.max(0, prev - 1));
  }, []);

  const handleCreateProfile = useCallback(async () => {
    const trimmed = code.trim();
    if (trimmed.length < 2) {
      setError("Escribí un nombre corto o código de al menos 2 caracteres (ej. BK-001).");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await createAndSelectProfile({
        code: trimmed,
        ageYears,
        wearsGlasses,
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
  }, [ageYears, code, completeOnboarding, createAndSelectProfile, wearsGlasses]);

  const enteringAnim = reducedMotion ? undefined : FadeInRight.duration(220);
  const exitingAnim = reducedMotion ? undefined : FadeOutLeft.duration(160);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: brand.canvas }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Top step progress bar */}
        <View style={styles.topBar}>
          <View style={styles.progressRow}>
            {Array.from({ length: TOTAL_STEPS }).map((_, idx) => {
              const active = idx <= step;
              return (
                <View
                  key={idx}
                  style={[
                    styles.progressSegment,
                    { backgroundColor: active ? brand.primary : brand.border },
                  ]}
                />
              );
            })}
          </View>

          {step < TOTAL_STEPS - 1 ? (
            <Pressable
              accessibilityRole="button"
              onPress={handleFinishWithoutNewProfile}
              hitSlop={10}
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
              testID="onboarding-skip"
            >
              <ThemedText variant="subhead" style={{ color: brand.textSecondary, fontWeight: "600" }}>
                Saltar
              </ThemedText>
            </Pressable>
          ) : (
            <View style={styles.skipSpacer} />
          )}
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {step === 0 ? (
            <Animated.View
              key="step-0"
              entering={enteringAnim}
              exiting={exitingAnim}
              style={styles.stepBody}
            >
              <View style={styles.heroVisual}>
                <View
                  style={[
                    styles.heroHaloOuter,
                    { backgroundColor: brand.primarySoft, borderColor: brand.border },
                  ]}
                >
                  <BlinkEyeMark size={92} animated />
                </View>
              </View>

              <View style={styles.textCenterBlock}>
                <ThemedText
                  variant="caption"
                  style={{ color: brand.primary, fontWeight: "700", letterSpacing: 0.6 }}
                >
                  BIENVENIDO A BLINK KIDS
                </ThemedText>
                <ThemedText
                  variant="largeTitle"
                  style={{ color: brand.textPrimary, textAlign: "center" }}
                >
                  Cuidá tu vista frente a las pantallas
                </ThemedText>
                <ThemedText
                  variant="body"
                  style={{ color: brand.textSecondary, textAlign: "center" }}
                >
                  Evaluaciones breves y cómodas para medir tu parpadeo y estabilidad visual en casa
                  o en consultorio.
                </ThemedText>
              </View>

              <View style={styles.featureList}>
                <FeatureRow
                  icon="clock"
                  tint={brand.primary}
                  tintBg={brand.primarySoft}
                  title="Pruebas rápidas de 2 minutos"
                  subtitle="Pensadas para niños y adolescentes de 8 a 17 años."
                />
                <FeatureRow
                  icon="target"
                  tint={brand.secondary}
                  tintBg={brand.secondarySoft}
                  title="Informes clínicos en PDF"
                  subtitle="Listos para compartir con tu oftalmólogo en un toque."
                />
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
              <View style={styles.heroVisual}>
                <View
                  style={[
                    styles.shieldHalo,
                    { backgroundColor: brand.primarySoft, borderColor: brand.primary },
                  ]}
                >
                  <AppIcon name="shield" size={48} color={brand.primary} />
                </View>
              </View>

              <View style={styles.textCenterBlock}>
                <ThemedText
                  variant="caption"
                  style={{ color: brand.primary, fontWeight: "700", letterSpacing: 0.6 }}
                >
                  PRIVACIDAD PEDIÁTRICA
                </ThemedText>
                <ThemedText
                  variant="largeTitle"
                  style={{ color: brand.textPrimary, textAlign: "center" }}
                >
                  Nunca grabamos video ni fotos
                </ThemedText>
                <ThemedText
                  variant="body"
                  style={{ color: brand.textSecondary, textAlign: "center" }}
                >
                  La cámara frontal solo se utiliza para analizar el movimiento de los párpados en
                  tiempo real.
                </ThemedText>
              </View>

              <View
                style={[
                  styles.trustCard,
                  {
                    backgroundColor: brand.surface,
                    borderColor: brand.border,
                    boxShadow: shadows.card,
                  },
                ]}
              >
                <TrustBullet text="Cada imagen se procesa en memoria y se descarta al instante." />
                <TrustBullet text="Los datos quedan únicamente en este teléfono (100% offline)." />
                <TrustBullet text="Podés usar un apodo o código anónimo (ej. BK-001) sin datos personales." />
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
                <>
                  <View style={styles.heroVisual}>
                    <View
                      style={[
                        styles.shieldHalo,
                        { backgroundColor: brand.successSoft, borderColor: brand.success },
                      ]}
                    >
                      <AppIcon name="check" size={44} color={brand.success} />
                    </View>
                  </View>

                  <View style={styles.textCenterBlock}>
                    <ThemedText
                      variant="caption"
                      style={{ color: brand.success, fontWeight: "700", letterSpacing: 0.6 }}
                    >
                      PERFIL LISTO
                    </ThemedText>
                    <ThemedText
                      variant="largeTitle"
                      style={{ color: brand.textPrimary, textAlign: "center" }}
                    >
                      ¡Todo listo, {activeProfile.code}!
                    </ThemedText>
                    <ThemedText
                      variant="body"
                      style={{ color: brand.textSecondary, textAlign: "center" }}
                    >
                      Ya tenés un perfil configurado en este dispositivo. Podés agregar otros
                      perfiles cuando quieras desde Inicio o Ajustes.
                    </ThemedText>
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.textBlock}>
                    <ThemedText
                      variant="caption"
                      style={{ color: brand.primary, fontWeight: "700", letterSpacing: 0.6 }}
                    >
                      PASO FINAL
                    </ThemedText>
                    <ThemedText variant="largeTitle" style={{ color: brand.textPrimary }}>
                      Creá tu primer perfil
                    </ThemedText>
                    <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
                      Solo pedimos lo mínimo necesario para adaptar los estímulos y guardar cada
                      evaluación.
                    </ThemedText>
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
                    <View style={styles.field}>
                      <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
                        Nombre corto o código anónimo
                      </ThemedText>
                      <TextInput
                        value={code}
                        onChangeText={(text) => {
                          setCode(text);
                          if (error) setError(null);
                        }}
                        placeholder="Ej. BK-001 o Sofía"
                        placeholderTextColor={brand.textSecondary}
                        autoCapitalize="words"
                        returnKeyType="done"
                        style={[
                          styles.input,
                          {
                            backgroundColor: brand.canvas,
                            borderColor: error ? brand.danger : brand.border,
                            color: brand.textPrimary,
                          },
                        ]}
                        testID="onboarding-profile-code"
                      />
                    </View>

                    <View style={styles.field}>
                      <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
                        Edad (8 a 17 años)
                      </ThemedText>
                      <View style={styles.ageRow}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Reducir edad"
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setAgeYears((prev) => Math.max(8, prev - 1));
                          }}
                          style={({ pressed }) => [
                            styles.stepperBtn,
                            {
                              backgroundColor: brand.canvas,
                              borderColor: brand.border,
                              opacity: pressed ? 0.7 : 1,
                            },
                          ]}
                        >
                          <ThemedText variant="title" style={{ color: brand.textPrimary }}>
                            −
                          </ThemedText>
                        </Pressable>

                        <View style={[styles.ageReadout, { backgroundColor: brand.primarySoft }]}>
                          <ThemedText variant="title" style={{ color: brand.primary }}>
                            {ageYears} años
                          </ThemedText>
                        </View>

                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Aumentar edad"
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setAgeYears((prev) => Math.min(17, prev + 1));
                          }}
                          style={({ pressed }) => [
                            styles.stepperBtn,
                            {
                              backgroundColor: brand.canvas,
                              borderColor: brand.border,
                              opacity: pressed ? 0.7 : 1,
                            },
                          ]}
                        >
                          <ThemedText variant="title" style={{ color: brand.textPrimary }}>
                            +
                          </ThemedText>
                        </Pressable>
                      </View>
                    </View>

                    <View style={styles.field}>
                      <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
                        ¿Usa anteojos?
                      </ThemedText>
                      <View style={styles.glassesRow}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ selected: !wearsGlasses }}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setWearsGlasses(false);
                          }}
                          style={[
                            styles.glassesChip,
                            {
                              backgroundColor: !wearsGlasses ? brand.primary : brand.canvas,
                              borderColor: !wearsGlasses ? brand.primary : brand.border,
                            },
                          ]}
                        >
                          <ThemedText
                            variant="subhead"
                            style={{
                              color: !wearsGlasses ? brand.onPrimary : brand.textPrimary,
                              fontWeight: !wearsGlasses ? "700" : "500",
                            }}
                          >
                            No usa
                          </ThemedText>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ selected: wearsGlasses }}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setWearsGlasses(true);
                          }}
                          style={[
                            styles.glassesChip,
                            {
                              backgroundColor: wearsGlasses ? brand.primary : brand.canvas,
                              borderColor: wearsGlasses ? brand.primary : brand.border,
                            },
                          ]}
                        >
                          <ThemedText
                            variant="subhead"
                            style={{
                              color: wearsGlasses ? brand.onPrimary : brand.textPrimary,
                              fontWeight: wearsGlasses ? "700" : "500",
                            }}
                          >
                            Sí, usa anteojos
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
        </ScrollView>

        {/* Bottom navigation controls */}
        <View style={styles.footer}>
          {step < TOTAL_STEPS - 1 ? (
            <View style={styles.footerRow}>
              {step > 0 ? (
                <Button title="Atrás" variant="ghost" onPress={handleBack} style={styles.backBtn} />
              ) : null}
              <Button
                title="Continuar"
                variant="primary"
                size="lg"
                onPress={handleNext}
                style={styles.flex}
                testID="onboarding-next"
              />
            </View>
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
                onPress={handleCreateProfile}
                testID="onboarding-create-profile"
              />
              <View style={styles.footerSecondaryRow}>
                <Button title="Atrás" variant="ghost" size="sm" onPress={handleBack} />
                <Button
                  title="Configurar después"
                  variant="ghost"
                  size="sm"
                  onPress={handleFinishWithoutNewProfile}
                />
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function FeatureRow({
  icon,
  tint,
  tintBg,
  title,
  subtitle,
}: {
  icon: AppIconName;
  tint: string;
  tintBg: string;
  title: string;
  subtitle: string;
}) {
  const brand = useBrandColors();
  return (
    <View
      style={[
        styles.featureRow,
        { backgroundColor: brand.surface, borderColor: brand.border, boxShadow: shadows.card },
      ]}
    >
      <View style={[styles.featureIcon, { backgroundColor: tintBg }]}>
        <AppIcon name={icon} size={22} color={tint} />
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

function TrustBullet({ text }: { text: string }) {
  const brand = useBrandColors();
  return (
    <View style={styles.trustRow}>
      <View style={[styles.trustCheck, { backgroundColor: brand.successSoft }]}>
        <AppIcon name="check" size={14} color={brand.success} />
      </View>
      <ThemedText variant="subhead" style={[styles.trustText, { color: brand.textPrimary }]}>
        {text}
      </ThemedText>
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
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.mdLg,
    paddingTop: spacing.smMd,
    paddingBottom: spacing.sm,
    gap: spacing.md,
  },
  progressRow: {
    flex: 1,
    flexDirection: "row",
    gap: spacing.xs,
  },
  progressSegment: {
    flex: 1,
    height: 4,
    borderRadius: radius.full,
  },
  skipSpacer: {
    width: 44,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.mdLg,
    paddingVertical: spacing.md,
  },
  stepBody: {
    gap: spacing.lg,
  },
  heroVisual: {
    alignItems: "center",
    paddingVertical: spacing.sm,
  },
  heroHaloOuter: {
    width: 132,
    height: 132,
    borderRadius: 40,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  shieldHalo: {
    width: 112,
    height: 112,
    borderRadius: 34,
    borderCurve: "continuous",
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  textCenterBlock: {
    alignItems: "center",
    gap: spacing.sm,
  },
  textBlock: {
    gap: spacing.xs,
  },
  featureList: {
    gap: spacing.smMd,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.md,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  featureText: {
    flex: 1,
    gap: 2,
  },
  trustCard: {
    padding: spacing.mdLg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.md,
  },
  trustRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.smMd,
  },
  trustCheck: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  trustText: {
    flex: 1,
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
  input: {
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    fontSize: 16,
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
    height: 48,
    borderRadius: radius.md,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  glassesRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  glassesChip: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
  },
  errorBox: {
    padding: spacing.smMd,
    borderRadius: radius.md,
    borderCurve: "continuous",
  },
  footer: {
    paddingHorizontal: spacing.mdLg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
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
