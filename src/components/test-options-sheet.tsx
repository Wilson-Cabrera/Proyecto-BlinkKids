import * as Haptics from "expo-haptics";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppIcon, type AppIconName } from "@/components/app-icon";
import { Button } from "@/components/button";
import { ThemedText } from "@/components/themed-text";
import { radius, spacing, useBrandColors } from "@/theme";

export interface TestActivityOption<T extends string> {
  id: T;
  title: string;
  subtitle: string;
  icon: AppIconName;
}

interface TestOptionsSheetProps<T extends string> {
  visible: boolean;
  onClose: () => void;
  accent?: "primary" | "secondary";
  activities: readonly TestActivityOption<T>[];
  selectedActivityId: T;
  onSelectActivity: (id: T) => void;
  durationsSec: readonly number[];
  selectedDurationSec: number;
  onSelectDuration: (sec: number) => void;
}

function formatDurationChip(sec: number): string {
  if (sec < 60) return `${sec} s`;
  return `${Math.round(sec / 60)} min`;
}

/**
 * Clean bottom sheet for switching test activity and duration without cluttering
 * the camera-first launch screen.
 */
export function TestOptionsSheet<T extends string>({
  visible,
  onClose,
  accent = "primary",
  activities,
  selectedActivityId,
  onSelectActivity,
  durationsSec,
  selectedDurationSec,
  onSelectDuration,
}: TestOptionsSheetProps<T>) {
  const brand = useBrandColors();
  const accentColor = accent === "secondary" ? brand.secondary : brand.primary;
  const accentSoft = accent === "secondary" ? brand.secondarySoft : brand.primarySoft;
  const onAccent = accent === "secondary" ? brand.onSecondary : brand.onPrimary;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar opciones"
          onPress={onClose}
          style={styles.backdrop}
        />

        <SafeAreaView
          edges={["bottom"]}
          style={[styles.sheet, { backgroundColor: brand.surface }]}
        >
          <View style={[styles.dragHandle, { backgroundColor: brand.border }]} />

          <View style={styles.header}>
            <ThemedText variant="title" style={{ color: brand.textPrimary }}>
              Actividad y duración
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeBtn,
                { backgroundColor: brand.surfaceMuted, opacity: pressed ? 0.72 : 1 },
              ]}
            >
              <AppIcon name="close" size={16} color={brand.textPrimary} />
            </Pressable>
          </View>

          {/* Activity radio group */}
          <View style={styles.group}>
            <ThemedText variant="subhead" style={{ color: brand.textSecondary, fontWeight: "600" }}>
              Actividad
            </ThemedText>
            <View style={styles.optionsList}>
              {activities.map((option) => {
                const selected = option.id === selectedActivityId;
                return (
                  <Pressable
                    key={option.id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      onSelectActivity(option.id);
                    }}
                    style={({ pressed }) => [
                      styles.activityTile,
                      {
                        backgroundColor: selected ? accentSoft : brand.canvas,
                        opacity: pressed ? 0.82 : 1,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.activityIconCircle,
                        { backgroundColor: brand.surface },
                      ]}
                    >
                      <AppIcon
                        name={option.icon}
                        size={19}
                        color={selected ? accentColor : brand.textSecondary}
                      />
                    </View>
                    <View style={styles.activityText}>
                      <ThemedText
                        variant="headline"
                        style={{ color: brand.textPrimary, fontSize: 16 }}
                      >
                        {option.title}
                      </ThemedText>
                      <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                        {option.subtitle}
                      </ThemedText>
                    </View>
                    <View
                      style={[
                        styles.radioCircle,
                        {
                          backgroundColor: selected ? accentColor : "transparent",
                          borderColor: selected ? accentColor : brand.border,
                        },
                      ]}
                    >
                      {selected ? <AppIcon name="check" size={12} color={onAccent} /> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Duration chips */}
          <View style={styles.group}>
            <ThemedText variant="subhead" style={{ color: brand.textSecondary, fontWeight: "600" }}>
              Duración
            </ThemedText>
            <View style={styles.durationRow}>
              {durationsSec.map((sec) => {
                const selected = sec === selectedDurationSec;
                return (
                  <Pressable
                    key={sec}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      onSelectDuration(sec);
                    }}
                    style={({ pressed }) => [
                      styles.durationChip,
                      {
                        backgroundColor: selected ? accentColor : brand.surfaceMuted,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <ThemedText
                      variant="subhead"
                      style={[
                        styles.tabularText,
                        {
                          color: selected ? onAccent : brand.textPrimary,
                          fontWeight: selected ? "700" : "600",
                        },
                      ]}
                    >
                      {formatDurationChip(sec)}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Button
            title="Listo"
            variant={accent === "secondary" ? "secondarySolid" : "primary"}
            size="md"
            onPress={onClose}
          />
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(9, 30, 100, 0.45)",
  },
  sheet: {
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    borderCurve: "continuous",
    paddingHorizontal: spacing.mdLg,
    paddingTop: spacing.smMd,
    paddingBottom: spacing.lg,
    gap: spacing.lg,
  },
  dragHandle: {
    width: 40,
    height: 4,
    borderRadius: radius.full,
    alignSelf: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  group: {
    gap: spacing.sm,
  },
  optionsList: {
    gap: spacing.sm,
  },
  activityTile: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.smMd,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.smMd,
    borderRadius: radius.lg,
    borderCurve: "continuous",
  },
  activityIconCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  activityText: {
    flex: 1,
    gap: 2,
  },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  durationRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  durationChip: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xs,
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
});
