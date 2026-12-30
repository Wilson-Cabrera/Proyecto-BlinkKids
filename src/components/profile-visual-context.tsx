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
  /** Compact borderless tonal mode for airy open-canvas layouts (e.g. Onboarding Step 4). */
  openLayout?: boolean;
}

export function ProfileVisualContextFields({
  value,
  onChange,
  openLayout = false,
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

  const divider = openLayout ? null : (
    <View style={[styles.divider, { backgroundColor: brand.border }]} />
  );

  return (
    <View style={[styles.container, openLayout && styles.openContainer]}>
      {/* 1. Corrección visual */}
      <View style={styles.field}>
        <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
          ¿Usa anteojos o lentes?
        </ThemedText>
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
        <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
          Pantallas por día (aprox.)
        </ThemedText>
        <View style={styles.chipsWrap}>
          {DAILY_SCREEN_HOURS_OPTIONS.map((option) => {
            const selected = value.dailyScreenHours === option.value;
            return (
              <SelectableChip
                key={option.value}
                label={option.shortLabel ? option.shortLabel.replace("/día", "") : option.label}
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
        <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
          ¿Nota molestias frente a pantallas?
        </ThemedText>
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
        <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
          ¿Usa gotas o lágrimas artificiales?
        </ThemedText>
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
          backgroundColor: selected ? brand.primary : brand.surfaceMuted,
          transform: [{ scale: pressed ? 0.96 : 1 }],
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <ThemedText
        variant="subhead"
        style={{
          color: selected ? brand.onPrimary : brand.textPrimary,
          fontWeight: selected ? "600" : "500",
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
  openContainer: {
    gap: spacing.mdLg,
  },
  field: {
    gap: spacing.sm,
  },
  chipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  chip: {
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    minHeight: 42,
    justifyContent: "center",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
});
