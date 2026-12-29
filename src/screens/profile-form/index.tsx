import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import {
  ProfileVisualContextFields,
  type ProfileVisualContextValue,
} from "@/components/profile-visual-context";
import { ThemedText } from "@/components/themed-text";
import { correctionImpliesGlasses, resolveVisionCorrection } from "@/core/profile-context";
import type { Profile } from "@/core/types";
import { useDatabase } from "@/db";
import { radius, shadows, spacing, type as typography, useBrandColors } from "@/theme";

type SexOption = NonNullable<Profile["sex"]>;

const SEX_OPTIONS: { value: SexOption; label: string }[] = [
  { value: "unspecified", label: "No especificar" },
  { value: "F", label: "Femenino" },
  { value: "M", label: "Masculino" },
  { value: "other", label: "Otro" },
];

const MIN_PEDIATRIC_AGE = 8;
const MAX_PEDIATRIC_AGE = 17;

function extractVisualContext(profile: Profile | null): ProfileVisualContextValue {
  if (!profile) {
    return {
      visionCorrection: "none",
      dailyScreenHours: undefined,
      primaryDevice: undefined,
      eyeSymptoms: [],
      eyeDropsUsage: undefined,
    };
  }
  return {
    visionCorrection: resolveVisionCorrection(profile.visionCorrection, profile.wearsGlasses),
    dailyScreenHours: profile.dailyScreenHours,
    primaryDevice: profile.primaryDevice,
    eyeSymptoms: profile.eyeSymptoms ?? [],
    eyeDropsUsage: profile.eyeDropsUsage,
  };
}

export function ProfileFormScreen() {
  const brand = useBrandColors();
  const params = useLocalSearchParams<{ profileId?: string }>();
  const { profiles, createAndSelectProfile, editProfile, removeProfile } = useDatabase();

  const editingProfile = useMemo(
    () => (params.profileId ? profiles.find((p) => p.id === params.profileId) ?? null : null),
    [params.profileId, profiles],
  );

  const [code, setCode] = useState(editingProfile?.code ?? "");
  const [ageYears, setAgeYears] = useState(editingProfile?.ageYears ?? 10);
  const [sex, setSex] = useState<SexOption>(editingProfile?.sex ?? "unspecified");
  const [visualContext, setVisualContext] = useState<ProfileVisualContextValue>(() =>
    extractVisualContext(editingProfile),
  );
  const [notes, setNotes] = useState(editingProfile?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (editingProfile) {
      setCode(editingProfile.code);
      setAgeYears(editingProfile.ageYears);
      setSex(editingProfile.sex ?? "unspecified");
      setVisualContext(extractVisualContext(editingProfile));
      setNotes(editingProfile.notes ?? "");
    }
  }, [editingProfile]);

  const adjustAge = (delta: number) => {
    setAgeYears((prev) => {
      const next = Math.min(MAX_PEDIATRIC_AGE, Math.max(MIN_PEDIATRIC_AGE, prev + delta));
      if (next !== prev) {
        Haptics.selectionAsync().catch(() => {});
      }
      return next;
    });
  };

  const handleSave = async () => {
    const trimmedCode = code.trim();
    if (trimmedCode.length < 2) {
      setErrorMessage("Ingresá un nombre o apodo de al menos 2 caracteres (ej. Sofía o Mateo).");
      return;
    }

    setSaving(true);
    setErrorMessage(null);

    const wearsGlasses = correctionImpliesGlasses(visualContext.visionCorrection);

    try {
      if (editingProfile) {
        await editProfile(editingProfile.id, {
          code: trimmedCode,
          ageYears,
          sex,
          wearsGlasses,
          visionCorrection: visualContext.visionCorrection,
          dailyScreenHours: visualContext.dailyScreenHours ?? null,
          primaryDevice: visualContext.primaryDevice ?? null,
          eyeSymptoms: visualContext.eyeSymptoms.length > 0 ? visualContext.eyeSymptoms : null,
          eyeDropsUsage: visualContext.eyeDropsUsage ?? null,
          notes: notes.trim() || null,
        });
      } else {
        await createAndSelectProfile({
          code: trimmedCode,
          ageYears,
          sex,
          wearsGlasses,
          visionCorrection: visualContext.visionCorrection,
          dailyScreenHours: visualContext.dailyScreenHours,
          primaryDevice: visualContext.primaryDevice,
          eyeSymptoms:
            visualContext.eyeSymptoms.length > 0 ? visualContext.eyeSymptoms : undefined,
          eyeDropsUsage: visualContext.eyeDropsUsage,
          notes: notes.trim() || undefined,
        });
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.back();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "No se pudo guardar el perfil.";
      setErrorMessage(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!editingProfile) return;
    Alert.alert(
      "Eliminar perfil",
      `¿Seguro que querés eliminar "${editingProfile.code}" y todas sus sesiones guardadas en este teléfono? Esta acción no se puede deshacer.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            setSaving(true);
            try {
              await removeProfile(editingProfile.id);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
              router.back();
            } finally {
              setSaving(false);
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView edges={["bottom"]} style={[styles.safeArea, { backgroundColor: brand.canvas }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {/* Datos básicos */}
          <View style={styles.section}>
            <ThemedText variant="eyebrow" style={{ color: brand.textSecondary }}>
              Datos básicos
            </ThemedText>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: brand.surface,
                  borderColor: brand.border,
                  boxShadow: shadows.card,
                },
              ]}
            >
              <View style={styles.field}>
                <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
                  Nombre o apodo
                </ThemedText>
                <TextInput
                  value={code}
                  onChangeText={(text) => {
                    setCode(text);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="Ej. Sofía o Mateo"
                  placeholderTextColor={brand.textSecondary}
                  autoCapitalize="words"
                  autoCorrect={false}
                  maxLength={40}
                  testID="profile-code-input"
                  style={[
                    styles.input,
                    typography.body,
                    {
                      backgroundColor: brand.canvas,
                      borderColor: errorMessage ? brand.danger : brand.border,
                      color: brand.textPrimary,
                    },
                  ]}
                />
                <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                  No hace falta apellido; todo se guarda solo en este teléfono.
                </ThemedText>
              </View>

              <View style={[styles.divider, { backgroundColor: brand.border }]} />

              <View style={styles.field}>
                <View style={styles.labelRow}>
                  <ThemedText
                    variant="subhead"
                    style={{ color: brand.textPrimary, fontWeight: "600" }}
                  >
                    Edad
                  </ThemedText>
                  <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                    De {MIN_PEDIATRIC_AGE} a {MAX_PEDIATRIC_AGE} años
                  </ThemedText>
                </View>

                <View style={styles.stepperRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Disminuir edad"
                    disabled={ageYears <= MIN_PEDIATRIC_AGE}
                    onPress={() => adjustAge(-1)}
                    style={({ pressed }) => [
                      styles.stepperBtn,
                      {
                        backgroundColor: brand.canvas,
                        borderColor: brand.border,
                        opacity: ageYears <= MIN_PEDIATRIC_AGE ? 0.35 : pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    <ThemedText variant="title" style={{ color: brand.textPrimary }}>
                      −
                    </ThemedText>
                  </Pressable>

                  <View
                    style={[
                      styles.ageDisplay,
                      { backgroundColor: brand.primarySoft, borderColor: brand.border },
                    ]}
                  >
                    <ThemedText variant="title" style={{ color: brand.primary }}>
                      {ageYears} años
                    </ThemedText>
                    <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                      {ageYears <= 12 ? "Grupo 8–12 años" : "Grupo 13–17 años"}
                    </ThemedText>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Aumentar edad"
                    disabled={ageYears >= MAX_PEDIATRIC_AGE}
                    onPress={() => adjustAge(1)}
                    style={({ pressed }) => [
                      styles.stepperBtn,
                      {
                        backgroundColor: brand.canvas,
                        borderColor: brand.border,
                        opacity: ageYears >= MAX_PEDIATRIC_AGE ? 0.35 : pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    <ThemedText variant="title" style={{ color: brand.textPrimary }}>
                      +
                    </ThemedText>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>

          {/* Hábitos y contexto visual */}
          <View style={styles.section}>
            <ThemedText variant="eyebrow" style={{ color: brand.textSecondary }}>
              Hábitos y contexto visual
            </ThemedText>

            <View
              style={[
                styles.card,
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
            </View>
          </View>

          {/* Detalles opcionales */}
          <View style={styles.section}>
            <ThemedText variant="eyebrow" style={{ color: brand.textSecondary }}>
              Detalles opcionales
            </ThemedText>

            <View
              style={[
                styles.card,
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
                  Sexo (opcional)
                </ThemedText>
                <View style={styles.chipsWrap}>
                  {SEX_OPTIONS.map((option) => {
                    const selected = sex === option.value;
                    return (
                      <Pressable
                        key={option.value}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setSex(option.value);
                        }}
                        style={({ pressed }) => [
                          styles.chip,
                          {
                            backgroundColor: selected ? brand.primary : brand.canvas,
                            borderColor: selected ? brand.primary : brand.border,
                            opacity: pressed ? 0.8 : 1,
                          },
                        ]}
                      >
                        <ThemedText
                          variant="subhead"
                          style={{
                            color: selected ? brand.onPrimary : brand.textPrimary,
                            fontWeight: selected ? "600" : "400",
                          }}
                        >
                          {option.label}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={[styles.divider, { backgroundColor: brand.border }]} />

              <View style={styles.field}>
                <ThemedText
                  variant="subhead"
                  style={{ color: brand.textPrimary, fontWeight: "600" }}
                >
                  Observaciones para el oftalmólogo (opcional)
                </ThemedText>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Ej. Próximo control en mayo, suele refregarse los ojos al leer..."
                  placeholderTextColor={brand.textSecondary}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  maxLength={300}
                  style={[
                    styles.textArea,
                    typography.body,
                    {
                      backgroundColor: brand.canvas,
                      borderColor: brand.border,
                      color: brand.textPrimary,
                    },
                  ]}
                />
              </View>
            </View>
          </View>

          {errorMessage ? (
            <View style={[styles.errorBox, { backgroundColor: brand.dangerSoft }]}>
              <ThemedText variant="subhead" style={{ color: brand.danger }}>
                {errorMessage}
              </ThemedText>
            </View>
          ) : null}

          <View style={styles.actions}>
            <Button
              title={editingProfile ? "Guardar cambios" : "Guardar perfil"}
              variant="primary"
              size="lg"
              loading={saving}
              onPress={handleSave}
              testID="profile-save-button"
            />
            {editingProfile ? (
              <Button
                title="Eliminar perfil"
                variant="danger"
                size="md"
                disabled={saving}
                onPress={handleDelete}
                testID="profile-delete-button"
              />
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: spacing.mdLg,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  section: {
    gap: spacing.sm,
  },
  card: {
    padding: spacing.mdLg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.md,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  field: {
    gap: spacing.sm,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: "continuous",
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: "continuous",
    padding: spacing.md,
    minHeight: 88,
  },
  stepperRow: {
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
  ageDisplay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 54,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: 1,
  },
  chipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  chip: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    minHeight: 40,
    justifyContent: "center",
  },
  errorBox: {
    padding: spacing.smMd,
    borderRadius: radius.md,
    borderCurve: "continuous",
  },
  actions: {
    gap: spacing.smMd,
    paddingTop: spacing.xs,
  },
});
