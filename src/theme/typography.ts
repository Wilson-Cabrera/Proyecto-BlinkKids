import { TextStyle } from "react-native";
import { colors } from "./colors";

export const type = {
  largeTitle: { fontSize: 32, lineHeight: 38, fontWeight: "700", color: colors.label },
  title: { fontSize: 22, lineHeight: 28, fontWeight: "700", color: colors.label },
  headline: { fontSize: 17, lineHeight: 23, fontWeight: "600", color: colors.label },
  body: { fontSize: 16, lineHeight: 23, fontWeight: "400", color: colors.label },
  subhead: { fontSize: 14, lineHeight: 20, fontWeight: "400", color: colors.secondaryLabel },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "500", color: colors.secondaryLabel },
} as const satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof type;
