import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { ThemedText } from "@/components/themed-text";
import { radius, useBrandColors } from "@/theme";

const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface TabMeasurement {
  x: number;
  width: number;
}

/**
 * Native-feeling segmented control with a UI-thread sliding indicator pill.
 * Measures options once via onLayout to support Dynamic Type and varying widths.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
}) {
  const brand = useBrandColors();
  const [layouts, setLayouts] = useState<Partial<Record<T, TabMeasurement>>>({});
  const pillX = useSharedValue(0);
  const pillWidth = useSharedValue(0);
  const hasMeasured = useSharedValue(false);

  useEffect(() => {
    const target = layouts[value];
    if (!target) return;

    if (!hasMeasured.get()) {
      pillX.set(target.x);
      pillWidth.set(target.width);
      hasMeasured.set(true);
      return;
    }

    pillX.set(
      withTiming(target.x, {
        duration: 240,
        easing: EASE_IN_OUT,
        reduceMotion: ReduceMotion.System,
      }),
    );
    pillWidth.set(
      withTiming(target.width, {
        duration: 240,
        easing: EASE_IN_OUT,
        reduceMotion: ReduceMotion.System,
      }),
    );
  }, [hasMeasured, layouts, pillWidth, pillX, value]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillX.get() }],
    width: pillWidth.get(),
    opacity: hasMeasured.get() ? 1 : 0,
  }));

  const handleLayout = (optValue: T) => (event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout;
    setLayouts((prev) => {
      const existing = prev[optValue];
      if (existing && existing.x === x && existing.width === width) {
        return prev;
      }
      return { ...prev, [optValue]: { x, width } };
    });
  };

  return (
    <View
      style={[
        styles.track,
        { backgroundColor: brand.surface, borderColor: brand.border },
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.pill,
          { backgroundColor: brand.primary },
          indicatorStyle,
        ]}
      />

      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onLayout={handleLayout(opt.value)}
            onPress={() => {
              if (!selected) {
                Haptics.selectionAsync().catch(() => {});
                onChange(opt.value);
              }
            }}
            style={styles.tab}
          >
            <ThemedText
              variant="subhead"
              style={{
                color: selected ? brand.onPrimary : brand.textSecondary,
                fontWeight: selected ? "700" : "500",
              }}
            >
              {opt.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    padding: 4,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    position: "relative",
  },
  pill: {
    position: "absolute",
    top: 4,
    bottom: 4,
    left: 0,
    borderRadius: radius.md,
    borderCurve: "continuous",
  },
  tab: {
    flex: 1,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
});
