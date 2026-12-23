import { Text, TextProps } from "react-native";
import { type, TypographyVariant } from "@/theme";

export type ThemedTextProps = TextProps & {
  variant?: TypographyVariant;
};

export function ThemedText({ variant = "body", style, ...props }: ThemedTextProps) {
  return <Text style={[type[variant], style]} {...props} />;
}
