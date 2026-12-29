import * as Haptics from "expo-haptics";
import { Link } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppIcon } from "@/components/app-icon";
import { Button } from "@/components/button";
import { ThemedText } from "@/components/themed-text";
import { formatDailyScreenHours, formatVisionCorrection } from "@/core/profile-context";
import { type ResearchSettings, useDatabase } from "@/db";
import { radius, shadows, spacing, useBrandColors } from "@/theme";

const DURATION_OPTIONS_SEC = [60, 120, 180, 300] as const;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function SettingsScreen() {
  const brand = useBrandColors();
  const {
    profiles,
    activeProfile,
    researchSettings,
    selectActiveProfile,
    updateResearchSettings,
    restoreDefaultResearchSettings,
  } = useDatabase();

  const [researchExpanded, setResearchExpanded] = useState(false);
  const [draft, setDraft] = useState<ResearchSettings>(researchSettings);
  const [savingResearch, setSavingResearch] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setDraft(researchSettings);
  }, [researchSettings]);

  const updateThreshold = (
    key: "startThreshold" | "endThreshold" | "incompleteMinPeak" | "completeMinPeak",
    delta: number,
  ) => {
    setDraft((prev) => {
      const t = { ...prev.blinkThresholds };
      const next = round2(Math.min(0.95, Math.max(0.05, t[key] + delta)));
      t[key] = next;

      // Keep scientific hysteresis ordering valid: end < start <= incomplete < complete
      if (t.endThreshold >= t.startThreshold) {
        if (key === "endThreshold") {
          t.endThreshold = round2(Math.max(0.05, t.startThreshold - 0.05));
        } else {
          t.endThreshold = round2(Math.max(0.05, next - 0.05));
        }
      }
      if (t.incompleteMinPeak < t.startThreshold) {
        t.incompleteMinPeak = t.startThreshold;
      }
      if (t.completeMinPeak <= t.incompleteMinPeak) {
        t.completeMinPeak = round2(Math.min(0.95, t.incompleteMinPeak + 0.05));
      }

      return { ...prev, blinkThresholds: t };
    });
    setSavedNotice(null);
    Haptics.selectionAsync().catch(() => {});
  };

  const handleSaveResearch = async () => {
    setSavingResearch(true);
    try {
      await updateResearchSettings(draft);
      setSavedNotice("Opciones avanzadas guardadas.");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } finally {
      setSavingResearch(false);
    }
  };

  const handleRestoreDefaults = () => {
    Alert.alert(
      "Restaurar valores recomendados",
      "Se volverán a aplicar los umbrales y duraciones recomendadas de Blink Kids (completo ≥ 80%, incompleto ≥ 25%, 2 minutos).",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Restaurar",
          onPress: async () => {
            setSavingResearch(true);
            try {
              await restoreDefaultResearchSettings();
              setSavedNotice("Valores recomendados restaurados.");
              Haptics.selectionAsync().catch(() => {});
            } finally {
              setSavingResearch(false);
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: brand.canvas }]}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      >
        <View style={styles.header}>
          <ThemedText variant="largeTitle" style={{ color: brand.textPrimary }}>
            Ajustes
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
            Administrá los perfiles de tu familia en este teléfono y las preferencias de las pruebas.
          </ThemedText>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
              Perfiles en este dispositivo
            </ThemedText>
            <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
              {profiles.length} {profiles.length === 1 ? "perfil" : "perfiles"}
            </ThemedText>
          </View>

          <View
            style={[
              styles.groupCard,
              { backgroundColor: brand.surface, borderColor: brand.border, boxShadow: shadows.card },
            ]}
          >
            {profiles.length === 0 ? (
              <View style={styles.emptyProfiles}>
                <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
                  Todavía no creaste ningún perfil local.
                </ThemedText>
              </View>
            ) : (
              profiles.map((profile, idx) => {
                const isActive = profile.id === activeProfile?.id;
                const isLast = idx === profiles.length - 1;
                return (
                  <View
                    key={profile.id}
                    style={[
                      styles.profileRow,
                      !isLast && { borderBottomWidth: 1, borderBottomColor: brand.border },
                    ]}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: isActive }}
                      onPress={() => {
                        if (!isActive) {
                          Haptics.selectionAsync().catch(() => {});
                          selectActiveProfile(profile.id).catch(() => {});
                        }
                      }}
                      style={({ pressed }) => [
                        styles.profileMain,
                        { opacity: pressed ? 0.75 : 1 },
                      ]}
                    >
                      <View
                        style={[
                          styles.radioOuter,
                          { borderColor: isActive ? brand.primary : brand.border },
                        ]}
                      >
                        {isActive ? (
                          <View style={[styles.radioInner, { backgroundColor: brand.primary }]} />
                        ) : null}
                      </View>
                      <View style={styles.profileInfo}>
                        <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
                          {profile.code}
                        </ThemedText>
                        <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                          {[
                            `${profile.ageYears} años`,
                            formatVisionCorrection(
                              profile.visionCorrection,
                              profile.wearsGlasses,
                              true,
                            ),
                            formatDailyScreenHours(profile.dailyScreenHours, true),
                            `${profile.sessionsCount} ${profile.sessionsCount === 1 ? "sesión" : "sesiones"}`,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </ThemedText>
                      </View>
                    </Pressable>

                    <Link
                      href={{ pathname: "/profile-form", params: { profileId: profile.id } }}
                      asChild
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Editar perfil ${profile.code}`}
                        style={({ pressed }) => [
                          styles.editChip,
                          {
                            backgroundColor: brand.canvas,
                            borderColor: brand.border,
                            opacity: pressed ? 0.7 : 1,
                          },
                        ]}
                      >
                        <ThemedText variant="caption" style={{ color: brand.primary }}>
                          Editar
                        </ThemedText>
                      </Pressable>
                    </Link>
                  </View>
                );
              })
            )}

            <View style={styles.groupFooter}>
              <Link href="/profile-form" asChild>
                <Button title="+ Agregar perfil" variant="secondary" testID="settings-add-profile" />
              </Link>
            </View>
          </View>
        </View>

        <View
          style={[
            styles.privacyCard,
            { backgroundColor: brand.primarySoft, borderColor: brand.border },
          ]}
        >
          <ThemedText variant="headline" style={{ color: brand.primary }}>
            Privacidad pediátrica y datos locales
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.textPrimary }}>
            Todos los perfiles y métricas se guardan únicamente en la base de datos local de este
            teléfono (SQLite). La cámara procesa cada cuadro en memoria sin grabar videos ni fotos.
          </ThemedText>
        </View>

        <View
          style={[
            styles.groupCard,
            { backgroundColor: brand.surface, borderColor: brand.border, boxShadow: shadows.card },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: researchExpanded }}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setResearchExpanded((prev) => !prev);
            }}
            style={styles.accordionHeader}
          >
            <View style={styles.profileInfo}>
              <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
                Opciones avanzadas
              </ThemedText>
              <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                Duración de pruebas, umbrales de detección y herramienta de diagnóstico
              </ThemedText>
            </View>
            <ThemedText variant="headline" style={{ color: brand.primary }}>
              {researchExpanded ? "Ocultar" : "Abrir"}
            </ThemedText>
          </Pressable>

          {researchExpanded ? (
            <View style={[styles.researchBody, { borderTopColor: brand.border }]}>
              <DurationSelector
                label="Duración Análisis del Parpadeo"
                valueSec={draft.defaultBlinkDurationSec}
                onSelect={(sec) => {
                  Haptics.selectionAsync().catch(() => {});
                  setDraft((prev) => ({ ...prev, defaultBlinkDurationSec: sec }));
                  setSavedNotice(null);
                }}
              />

              <DurationSelector
                label="Duración Visual Stability Test"
                valueSec={draft.defaultStabilityDurationSec}
                onSelect={(sec) => {
                  Haptics.selectionAsync().catch(() => {});
                  setDraft((prev) => ({ ...prev, defaultStabilityDurationSec: sec }));
                  setSavedNotice(null);
                }}
              />

              <ThresholdStepper
                label="Umbral parpadeo completo"
                hint="Cierre mínimo para clasificar como completo (estándar: 80%)"
                value={draft.blinkThresholds.completeMinPeak}
                onDec={() => updateThreshold("completeMinPeak", -0.05)}
                onInc={() => updateThreshold("completeMinPeak", 0.05)}
              />

              <ThresholdStepper
                label="Umbral parpadeo incompleto"
                hint="Pico mínimo para contar como incompleto (estándar: 25%)"
                value={draft.blinkThresholds.incompleteMinPeak}
                onDec={() => updateThreshold("incompleteMinPeak", -0.05)}
                onInc={() => updateThreshold("incompleteMinPeak", 0.05)}
              />

              <ThresholdStepper
                label="Inicio de evento (histéresis)"
                hint="Nivel de cierre donde inicia un parpadeo (estándar: 20%)"
                value={draft.blinkThresholds.startThreshold}
                onDec={() => updateThreshold("startThreshold", -0.05)}
                onInc={() => updateThreshold("startThreshold", 0.05)}
              />

              <ThresholdStepper
                label="Cierre de evento (histéresis)"
                hint="Nivel donde finaliza el parpadeo (estándar: 15%)"
                value={draft.blinkThresholds.endThreshold}
                onDec={() => updateThreshold("endThreshold", -0.05)}
                onInc={() => updateThreshold("endThreshold", 0.05)}
              />

              {savedNotice ? (
                <View style={[styles.noticeBox, { backgroundColor: brand.successSoft }]}>
                  <ThemedText variant="caption" style={{ color: brand.success }}>
                    {savedNotice}
                  </ThemedText>
                </View>
              ) : null}

              <View style={styles.researchActions}>
                <Button
                  title="Guardar ajustes"
                  variant="primary"
                  loading={savingResearch}
                  onPress={handleSaveResearch}
                />
                <Button
                  title="Restaurar valores recomendados"
                  variant="ghost"
                  disabled={savingResearch}
                  onPress={handleRestoreDefaults}
                />
              </View>

              <View style={[styles.labBox, { backgroundColor: brand.canvas, borderColor: brand.border }]}>
                <View style={styles.labHeader}>
                  <AppIcon name="sliders" size={18} color={brand.primary} />
                  <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
                    Laboratorio de Parpadeo (Diagnóstico)
                  </ThemedText>
                </View>
                <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                  Herramienta técnica en vivo para probar FPS, encuadre y señal ocular de MediaPipe.
                </ThemedText>
                <Link href="/vision-lab" asChild>
                  <Button
                    title="Abrir laboratorio en vivo"
                    variant="secondary"
                    size="sm"
                    testID="settings-open-vision-lab"
                  />
                </Link>
              </View>
            </View>
          ) : null}
        </View>

        <Link href="/onboarding" asChild>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
            }}
            style={({ pressed }) => [
              styles.onboardingRow,
              {
                backgroundColor: brand.surface,
                borderColor: brand.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
            testID="settings-replay-onboarding"
          >
            <View style={styles.profileInfo}>
              <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
                Ver bienvenida inicial
              </ThemedText>
              <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                Repasar la presentación de privacidad y primeros pasos de Blink Kids
              </ThemedText>
            </View>
            <AppIcon name="chevron" size={16} color={brand.textSecondary} />
          </Pressable>
        </Link>
      </ScrollView>
    </SafeAreaView>
  );
}

function DurationSelector({
  label,
  valueSec,
  onSelect,
}: {
  label: string;
  valueSec: number;
  onSelect: (sec: number) => void;
}) {
  const brand = useBrandColors();
  return (
    <View style={styles.researchField}>
      <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
        {label}
      </ThemedText>
      <View style={styles.durationRow}>
        {DURATION_OPTIONS_SEC.map((sec) => {
          const selected = valueSec === sec;
          return (
            <Pressable
              key={sec}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onSelect(sec)}
              style={({ pressed }) => [
                styles.durationChip,
                {
                  backgroundColor: selected ? brand.primary : brand.canvas,
                  borderColor: selected ? brand.primary : brand.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <ThemedText
                variant="caption"
                style={{
                  color: selected ? brand.onPrimary : brand.textPrimary,
                  fontWeight: selected ? "700" : "500",
                }}
              >
                {sec / 60} min
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ThresholdStepper({
  label,
  hint,
  value,
  onDec,
  onInc,
}: {
  label: string;
  hint: string;
  value: number;
  onDec: () => void;
  onInc: () => void;
}) {
  const brand = useBrandColors();
  return (
    <View style={styles.thresholdRow}>
      <View style={styles.profileInfo}>
        <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
          {label}
        </ThemedText>
        <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
          {hint}
        </ThemedText>
      </View>
      <View style={styles.thresholdControls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Reducir ${label}`}
          onPress={onDec}
          style={({ pressed }) => [
            styles.miniBtn,
            { backgroundColor: brand.canvas, borderColor: brand.border, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
            −
          </ThemedText>
        </Pressable>
        <ThemedText
          variant="headline"
          style={[styles.thresholdValue, { color: brand.primary }]}
        >
          {Math.round(value * 100)}%
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Aumentar ${label}`}
          onPress={onInc}
          style={({ pressed }) => [
            styles.miniBtn,
            { backgroundColor: brand.canvas, borderColor: brand.border, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
            +
          </ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: spacing.mdLg,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  header: {
    gap: spacing.xs,
  },
  section: {
    gap: spacing.sm,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  groupCard: {
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    overflow: "hidden",
  },
  emptyProfiles: {
    padding: spacing.md,
  },
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.smMd,
    gap: spacing.sm,
  },
  profileMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.smMd,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: radius.full,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  radioInner: {
    width: 11,
    height: 11,
    borderRadius: radius.full,
  },
  profileInfo: {
    flex: 1,
    gap: 2,
  },
  editChip: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
    borderWidth: 1,
    minHeight: 34,
    justifyContent: "center",
  },
  groupFooter: {
    padding: spacing.md,
    paddingTop: spacing.sm,
  },
  privacyCard: {
    padding: spacing.md,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.xs,
  },
  accordionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: spacing.md,
    gap: spacing.smMd,
  },
  researchBody: {
    borderTopWidth: 1,
    padding: spacing.md,
    gap: spacing.md,
  },
  researchField: {
    gap: spacing.sm,
  },
  durationRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  durationChip: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
  },
  thresholdRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.smMd,
  },
  thresholdControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  miniBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  thresholdValue: {
    minWidth: 46,
    textAlign: "center",
  },
  noticeBox: {
    padding: spacing.smMd,
    borderRadius: radius.md,
    borderCurve: "continuous",
  },
  researchActions: {
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  labBox: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  labHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  onboardingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: spacing.md,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.smMd,
  },
});
