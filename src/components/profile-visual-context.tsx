import * as Haptics from "expo-haptics";
import { Pressable, StyleSheet, View } from "react-native";
import {
  DAILY_SCREEN_HOURS_OPTIONS,
  EYE_DROPS_OPTIONS,
  EYE_SYMPTOM_OPTIONS,
  PRIMARY_DEVICE_OPTIONS,
  VISION_CORRECTION_OPTIONS,
} from "@/core/profile-context";
import type {
  DailyScreenHours,
  EyeDropsUsage,
  EyeSymptom,
  PrimaryScreenDevice,
  VisionCorrection,
} from "@/core/types";
import { radius, spacing, useBrandColors } from "@/theme";
import { ThemedText } from "./themed-text";

export interface ProfileVisualContextValue {
  visionCorrection: VisionCorrection;
  dailyScreenHours?: DailyScreenHours;
  primaryDevice?: PrimaryScreenDevice;
  eyeSymptoms: EyeSymptom[];
  eyeDropsUsage?: EyeDropsUsage;
}

interface ProfileVisualContextFieldsProps {
  value: ProfileVisualContextValue;
  onChange: (next: ProfileVisualContextValue) => void;
  /** Optional card wrapper styling (used inside onboarding's grouped card). */
  embedded?: boolean;
}

export function ProfileVisualContextFields({
  value,
  onChange,
  embedded = false,
}: ProfileVisualContextFieldsProps) {
  const brand = useBrandColors();

  const handleToggleSymptom = (symptom: EyeSymptom) => {
    Haptics.selectionAsync().catch(() => {});
    const exists = value.eyeSymptoms.includes(symptom);
    const nextSymptoms = exists
      ? value.eyeSymptoms.filter((item) => item !== symptom)
      : [...value.eyeSymptoms, symptom];
    onChange({ ...value, eyeSymptoms: nextSymptoms });
  };

  const handleClearSymptoms = () => {
    if (value.eyeSymptoms.length === 0) return;
    Haptics.selectionAsync().catch(() => {});
    onChange({ ...value, eyeSymptoms: [] });
  };

  const divider = <View style={[styles.divider, { backgroundColor: brand.border }]} />;

  return (
    <View style={[styles.container, embedded && styles.embeddedContainer]}>
      {/* 1. Corrección visual */}
      <View style={styles.field}>
        <View style={styles.labelBlock}>
          <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
            ¿Usa anteojos o lentes de contacto?
          </ThemedText>
          <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
            Ayuda a ajustar la detección y a interpretar mejor cada prueba.
          </ThemedText>
        </View>
        <View style={styles.chipsWrap}>
          {VISION_CORRECTION_OPTIONS.map((option) => {
            const selected = value.visionCorrection === option.value;
            return (
              <SelectableChip
                key={option.value}
                label={option.label}
                selected={selected}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onChange({ ...value, visionCorrection: option.value });
                }}
              />
            );
          })}
        </View>
      </View>

      {divider}

      {/* 2. Horas de pantalla por día */}
      <View style={styles.field}>
        <View style={styles.labelBlock}>
          <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
            Horas de pantalla por día (aprox.)
          </ThemedText>
          <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
            Sumando celular, tablet, computadora, tele o consola.
          </ThemedText>
        </View>
        <View style={styles.chipsWrap}>
          {DAILY_SCREEN_HOURS_OPTIONS.map((option) => {
            const selected = value.dailyScreenHours === option.value;
            return (
              <SelectableChip
                key={option.value}
                label={option.label}
                selected={selected}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onChange({
                    ...value,
                    dailyScreenHours: selected ? undefined : option.value,
                  });
                }}
              />
            );
          })}
        </View>
      </View>

      {divider}

      {/* 3. Dispositivo principal */}
      <View style={styles.field}>
        <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
          Pantalla que más usa
        </ThemedText>
        <View style={styles.chipsWrap}>
          {PRIMARY_DEVICE_OPTIONS.map((option) => {
            const selected = value.primaryDevice === option.value;
            return (
              <SelectableChip
                key={option.value}
                label={option.label}
                selected={selected}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onChange({
                    ...value,
                    primaryDevice: selected ? undefined : option.value,
                  });
                }}
              />
            );
          })}
        </View>
      </View>

      {divider}

      {/* 4. Molestias habituales (selección múltiple) */}
      <View style={styles.field}>
        <View style={styles.labelBlock}>
          <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
            ¿Suele notar molestias frente a pantallas?
          </ThemedText>
          <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
            Podés marcar una o varias opciones.
          </ThemedText>
        </View>
        <View style={styles.chipsWrap}>
          <SelectableChip
            label="Ninguna"
            selected={value.eyeSymptoms.length === 0}
            onPress={handleClearSymptoms}
          />
          {EYE_SYMPTOM_OPTIONS.map((option) => {
            const selected = value.eyeSymptoms.includes(option.value);
            return (
              <SelectableChip
                key={option.value}
                label={option.label}
                selected={selected}
                onPress={() => handleToggleSymptom(option.value)}
              />
            );
          })}
        </View>
      </View>

      {divider}

      {/* 5. Gotas / tratamiento ocular */}
      <View style={styles.field}>
        <View style={styles.labelBlock}>
          <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
            ¿Usa gotas o lágrimas artificiales?
          </ThemedText>
          <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
            Dato útil para el informe que compartís con tu oftalmólogo.
          </ThemedText>
        </View>
        <View style={styles.chipsWrap}>
          {EYE_DROPS_OPTIONS.map((option) => {
            const selected = value.eyeDropsUsage === option.value;
            return (
              <SelectableChip
                key={option.value}
                label={option.label}
                selected={selected}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onChange({
                    ...value,
                    eyeDropsUsage: selected ? undefined : option.value,
                  });
                }}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

function SelectableChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const brand = useBrandColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? brand.primary : brand.canvas,
          borderColor: selected ? brand.primary : brand.border,
          opacity: pressed ? 0.78 : 1,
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
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  embeddedContainer: {
    gap: spacing.md,
  },
  field: {
    gap: spacing.sm,
  },
  labelBlock: {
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
  divider: {
    height: StyleSheet.hairlineWidth,
  },
});
