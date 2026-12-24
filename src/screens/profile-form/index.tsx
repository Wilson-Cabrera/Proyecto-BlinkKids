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
  Switch,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { ThemedText } from "@/components/themed-text";
import type { Profile } from "@/core/types";
import { useDatabase } from "@/db";
import { radius, spacing, type as typography, useBrandColors } from "@/theme";

type SexOption = NonNullable<Profile["sex"]>;

const SEX_OPTIONS: { value: SexOption; label: string }[] = [
  { value: "unspecified", label: "No especificar" },
  { value: "F", label: "Femenino" },
  { value: "M", label: "Masculino" },
  { value: "other", label: "Otro" },
];

const MIN_PEDIATRIC_AGE = 8;
const MAX_PEDIATRIC_AGE = 17;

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
  const [wearsGlasses, setWearsGlasses] = useState(editingProfile?.wearsGlasses ?? false);
  const [notes, setNotes] = useState(editingProfile?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (editingProfile) {
      setCode(editingProfile.code);
      setAgeYears(editingProfile.ageYears);
      setSex(editingProfile.sex ?? "unspecified");
      setWearsGlasses(editingProfile.wearsGlasses);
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
    if (!trimmedCode) {
      setErrorMessage("Ingresá un nombre corto o código de paciente (por ejemplo, BK-001).");
      return;
    }

    setSaving(true);
    setErrorMessage(null);

    try {
      if (editingProfile) {
        await editProfile(editingProfile.id, {
          code: trimmedCode,
          ageYears,
          sex,
          wearsGlasses,
          notes: notes.trim() || null,
        });
      } else {
        await createAndSelectProfile({
          code: trimmedCode,
          ageYears,
          sex,
          wearsGlasses,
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
      `¿Seguro que querés eliminar "${editingProfile.code}" y todas sus sesiones guardadas en este dispositivo? Esta acción no se puede deshacer.`,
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
          <View style={styles.field}>
            <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
              Nombre o código del paciente
            </ThemedText>
            <TextInput
              value={code}
              onChangeText={(text) => {
                setCode(text);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Ej: Sofía o BK-001"
              placeholderTextColor={brand.textSecondary}
              autoCapitalize="words"
              autoCorrect={false}
              maxLength={40}
              testID="profile-code-input"
              style={[
                styles.input,
                typography.body,
                {
                  backgroundColor: brand.surface,
                  borderColor: errorMessage ? brand.danger : brand.border,
                  color: brand.textPrimary,
                },
              ]}
            />
            <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
              En uso clínico podés usar un código anónimo para resguardar la identidad del menor.
            </ThemedText>
          </View>

          <View style={styles.field}>
            <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
              Edad (8 a 17 años)
            </ThemedText>
            <View
              style={[
                styles.stepperBox,
                { backgroundColor: brand.surface, borderColor: brand.border },
              ]}
            >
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

              <View style={styles.ageDisplay}>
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

          <View
            style={[
              styles.switchRow,
              { backgroundColor: brand.surface, borderColor: brand.border },
            ]}
          >
            <View style={styles.switchLabel}>
              <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
                Usa anteojos habitualmente
              </ThemedText>
              <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                Contexto clínico relevante para calibración e interpretación de resultados.
              </ThemedText>
            </View>
            <Switch
              value={wearsGlasses}
              onValueChange={(next) => {
                Haptics.selectionAsync().catch(() => {});
                setWearsGlasses(next);
              }}
              trackColor={{ false: brand.border, true: brand.primary }}
              thumbColor={brand.onPrimary}
            />
          </View>

          <View style={styles.field}>
            <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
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
                        backgroundColor: selected ? brand.primary : brand.surface,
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

          <View style={styles.field}>
            <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
              Notas clínicas (opcional)
            </ThemedText>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Ej: Control semestral, refiere ardor al leer en tablet..."
              placeholderTextColor={brand.textSecondary}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              maxLength={300}
              style={[
                styles.textArea,
                typography.body,
                {
                  backgroundColor: brand.surface,
                  borderColor: brand.border,
                  color: brand.textPrimary,
                },
              ]}
            />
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
    gap: spacing.lg,
  },
  field: {
    gap: spacing.sm,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: "continuous",
    paddingHorizontal: spacing.md,
    minHeight: 50,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: "continuous",
    padding: spacing.md,
    minHeight: 92,
  },
  stepperBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: spacing.smMd,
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
    alignItems: "center",
    gap: 2,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: spacing.md,
    gap: spacing.md,
  },
  switchLabel: {
    flex: 1,
    gap: 2,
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
