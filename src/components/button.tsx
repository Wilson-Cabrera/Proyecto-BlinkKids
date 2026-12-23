import { ActivityIndicator, Pressable, StyleProp, ViewStyle } from "react-native";
import { radius, spacing, useBrandColors } from "@/theme";
import { ThemedText } from "./themed-text";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const sizes = {
  sm: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md, minHeight: 40 },
  md: { paddingVertical: spacing.smMd, paddingHorizontal: spacing.lg, minHeight: 48 },
  lg: { paddingVertical: spacing.md, paddingHorizontal: spacing.xl, minHeight: 58 },
} as const;

export type ButtonProps = {
  title: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  testID?: string;
};

export function Button({
  title,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  style,
  onPress,
  testID,
}: ButtonProps) {
  const brand = useBrandColors();

  const paletteByVariant = {
    primary: { bg: brand.primary, fg: brand.onPrimary, border: "transparent" },
    secondary: { bg: brand.secondarySoft, fg: brand.secondary, border: "transparent" },
    ghost: { bg: "transparent", fg: brand.primary, border: brand.border },
    danger: { bg: brand.danger, fg: brand.onPrimary, border: "transparent" },
  } as const;

  const colorsForVariant = paletteByVariant[variant];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          backgroundColor: colorsForVariant.bg,
          borderColor: colorsForVariant.border,
          borderWidth: variant === "ghost" ? 1 : 0,
          borderRadius: radius.lg,
          borderCurve: "continuous",
          alignItems: "center",
          justifyContent: "center",
          opacity: isDisabled ? 0.45 : pressed ? 0.8 : 1,
          ...sizes[size],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colorsForVariant.fg} />
      ) : (
        <ThemedText variant="headline" style={{ color: colorsForVariant.fg }}>
          {title}
        </ThemedText>
      )}
    </Pressable>
  );
}
