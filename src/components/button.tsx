import { ActivityIndicator, Pressable, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { radius, spacing, useBrandColors } from "@/theme";
import { AppIcon, type AppIconName } from "./app-icon";
import { ThemedText } from "./themed-text";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "secondarySolid"
  | "inverted"
  | "ghost"
  | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const PRESS_EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

const sizes = {
  sm: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md, minHeight: 40 },
  md: { paddingVertical: spacing.smMd, paddingHorizontal: spacing.lg, minHeight: 50 },
  lg: { paddingVertical: spacing.md, paddingHorizontal: spacing.xl, minHeight: 58 },
} as const;

export type ButtonProps = {
  title: string;
  icon?: AppIconName;
  variant?: ButtonVariant;
  size?: ButtonSize;
  pill?: boolean;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  testID?: string;
};

export function Button({
  title,
  icon,
  variant = "primary",
  size = "md",
  pill = true,
  loading = false,
  disabled = false,
  style,
  onPress,
  testID,
}: ButtonProps) {
  const brand = useBrandColors();
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const pressOpacity = useSharedValue(1);

  const paletteByVariant = {
    primary: { bg: brand.primary, fg: brand.onPrimary, border: "transparent" },
    secondary: { bg: brand.secondarySoft, fg: brand.secondary, border: "transparent" },
    secondarySolid: { bg: brand.secondary, fg: brand.onSecondary, border: "transparent" },
    inverted: { bg: brand.heroButtonBg, fg: brand.heroButtonFg, border: "transparent" },
    ghost: { bg: "transparent", fg: brand.primary, border: brand.border },
    danger: { bg: brand.danger, fg: brand.onPrimary, border: "transparent" },
  } as const;

  const colorsForVariant = paletteByVariant[variant];
  const isDisabled = disabled || loading;

  const handlePressIn = () => {
    if (isDisabled) return;
    pressOpacity.set(withTiming(0.86, { duration: 110, easing: PRESS_EASE_OUT }));
    if (!reducedMotion) {
      scale.set(
        withTiming(0.97, {
          duration: 110,
          easing: PRESS_EASE_OUT,
          reduceMotion: ReduceMotion.System,
        }),
      );
    }
  };

  const handlePressOut = () => {
    pressOpacity.set(withTiming(1, { duration: 120, easing: PRESS_EASE_OUT }));
    scale.set(
      withTiming(1, {
        duration: 120,
        easing: PRESS_EASE_OUT,
        reduceMotion: ReduceMotion.System,
      }),
    );
  };

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: isDisabled ? 0.45 : pressOpacity.get(),
    transform: [{ scale: scale.get() }],
  }));

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      pressRetentionOffset={16}
      style={style}
    >
      <Animated.View
        style={[
          styles.base,
          {
            backgroundColor: colorsForVariant.bg,
            borderColor: colorsForVariant.border,
            borderWidth: variant === "ghost" ? 1 : 0,
            borderRadius: pill ? radius.full : radius.lg,
            ...sizes[size],
          },
          animatedStyle,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={colorsForVariant.fg} />
        ) : (
          <View style={styles.contentRow}>
            {icon ? <AppIcon name={icon} size={18} color={colorsForVariant.fg} /> : null}
            <ThemedText variant="headline" style={{ color: colorsForVariant.fg }}>
              {title}
            </ThemedText>
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  contentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
});
