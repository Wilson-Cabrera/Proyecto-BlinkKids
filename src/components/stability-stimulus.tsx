import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ThemedText } from "@/components/themed-text";
import { radius, shadows, spacing, useBrandColors } from "@/theme";

export type StabilityStimulusId = "sharp_letters" | "sharp_symbols" | "sharp_reading";

export interface StabilityStimulusOption {
  id: StabilityStimulusId;
  title: string;
  subtitle: string;
}

export const STABILITY_STIMULUS_OPTIONS: readonly StabilityStimulusOption[] = [
  {
    id: "sharp_letters",
    title: "Letras de precisión",
    subtitle: "Filas de alto contraste y bordes nítidos para notar cualquier borrosidad",
  },
  {
    id: "sharp_symbols",
    title: "Símbolos y figuras",
    subtitle: "Formas geométricas nítidas con orientaciones claras sin necesidad de leer",
  },
  {
    id: "sharp_reading",
    title: "Lectura sostenida",
    subtitle: "Textos breves y estáticos adaptados a tu edad para evaluar fatiga visual",
  },
];

interface LetterChart {
  label: string;
  rows: readonly { size: number; tracking: number; text: string }[];
}

const LETTER_CHARTS: readonly LetterChart[] = [
  {
    label: "Lámina A",
    rows: [
      { size: 32, tracking: 8, text: "H  Z  N" },
      { size: 24, tracking: 6, text: "D  K  R  V" },
      { size: 19, tracking: 5, text: "C  O  S  Z  H" },
      { size: 15, tracking: 4, text: "N  V  K  D  R  O" },
      { size: 13, tracking: 3, text: "Z  H  C  S  K  N  V" },
    ],
  },
  {
    label: "Lámina B",
    rows: [
      { size: 32, tracking: 8, text: "R  K  C" },
      { size: 24, tracking: 6, text: "V  H  O  S" },
      { size: 19, tracking: 5, text: "D  N  Z  R  K" },
      { size: 15, tracking: 4, text: "S  C  H  V  O  Z" },
      { size: 13, tracking: 3, text: "K  D  N  R  C  H  S" },
    ],
  },
  {
    label: "Lámina C",
    rows: [
      { size: 32, tracking: 8, text: "O  S  D" },
      { size: 24, tracking: 6, text: "N  C  Z  H" },
      { size: 19, tracking: 5, text: "V  R  K  O  D" },
      { size: 15, tracking: 4, text: "H  Z  S  N  C  K" },
      { size: 13, tracking: 3, text: "R  O  V  D  H  Z  C" },
    ],
  },
];

type OpeningDirection = "right" | "left" | "top" | "bottom";

interface SymbolRow {
  size: number;
  stroke: number;
  items: readonly OpeningDirection[];
}

const SYMBOL_CHARTS: readonly { label: string; rows: readonly SymbolRow[] }[] = [
  {
    label: "Patrón 1",
    rows: [
      { size: 36, stroke: 6, items: ["right", "top", "left"] },
      { size: 28, stroke: 5, items: ["bottom", "right", "left", "top"] },
      { size: 22, stroke: 4, items: ["left", "bottom", "top", "right", "left"] },
      { size: 17, stroke: 3, items: ["top", "right", "bottom", "left", "top", "right"] },
    ],
  },
  {
    label: "Patrón 2",
    rows: [
      { size: 36, stroke: 6, items: ["left", "bottom", "right"] },
      { size: 28, stroke: 5, items: ["top", "left", "bottom", "right"] },
      { size: 22, stroke: 4, items: ["right", "top", "left", "bottom", "top"] },
      { size: 17, stroke: 3, items: ["bottom", "left", "right", "top", "bottom", "left"] },
    ],
  },
];

interface SharpReadingPassage {
  topic: string;
  title: string;
  body: string;
}

const SHARP_READING_KIDS: readonly SharpReadingPassage[] = [
  {
    topic: "Exploración",
    title: "Cómo ven los camaleones",
    body: "Cada ojo de un camaleón puede moverse por separado para mirar en dos direcciones distintas al mismo tiempo. Cuando encuentra un insecto, ambos ojos enfocan el mismo punto con mucha precisión.",
  },
  {
    topic: "Astronomía",
    title: "Los anillos brillantes de Saturno",
    body: "Aunque desde lejos parecen cintas sólidas, los anillos de Saturno están formados por millones de fragmentos de hielo y roca que giran ordenadamente alrededor del planeta.",
  },
  {
    topic: "Naturaleza",
    title: "El vuelo silencioso de las lechuzas",
    body: "Las plumas de las lechuzas tienen bordes muy finos que suavizan el paso del aire. Gracias a ese diseño natural pueden deslizarse en la oscuridad casi sin hacer ruido.",
  },
];

const SHARP_READING_TEENS: readonly SharpReadingPassage[] = [
  {
    topic: "Óptica",
    title: "La película lagrimal como lente óptica",
    body: "La capa más externa del ojo es una película delgada de lágrimas que alisa la superficie corneal. Cuando se evapora entre parpadeos, la imagen puede perder nitidez hasta el próximo parpadeo completo.",
  },
  {
    topic: "Física",
    title: "Por qué el cielo cambia de color al atardecer",
    body: "Cuando el Sol desciende cerca del horizonte, su luz atraviesa una capa más extensa de atmósfera. Las longitudes de onda azules se dispersan primero y llegan con mayor intensidad los tonos cálidos.",
  },
  {
    topic: "Tecnología",
    title: "Cómo construye nitidez una pantalla digital",
    body: "Cada letra que leés está compuesta por cientos de píxeles diminutos organizados en una grilla exacta. Mantener la mirada fija sobre texto de alto contraste exige una superficie ocular estable.",
  },
];

/**
 * High-contrast, static, sharp-edged visual stimulus for the Blink Kids Visual Stability Test.
 * Intentionally avoids motion or blur effects so any perceived blurriness reflects ocular stability.
 */
export function StabilityStimulus({
  stimulusId,
  ageYears,
  highlighted,
}: {
  stimulusId: StabilityStimulusId;
  ageYears: number;
  /** Subtle border emphasis while asking the child to blink & reassess clarity. */
  highlighted?: boolean;
}) {
  if (stimulusId === "sharp_symbols") {
    return <SharpSymbolsStimulus highlighted={highlighted} />;
  }
  if (stimulusId === "sharp_reading") {
    return <SharpReadingStimulus ageYears={ageYears} highlighted={highlighted} />;
  }
  return <SharpLettersStimulus highlighted={highlighted} />;
}

function SharpLettersStimulus({ highlighted }: { highlighted?: boolean }) {
  const brand = useBrandColors();
  const [chartIndex, setChartIndex] = useState(0);
  const chart = LETTER_CHARTS[chartIndex % LETTER_CHARTS.length];

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: brand.surface,
          borderColor: highlighted ? brand.secondary : brand.border,
          borderWidth: highlighted ? 2 : 1,
          boxShadow: shadows.card,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={[styles.badge, { backgroundColor: brand.secondarySoft }]}>
          <ThemedText variant="caption" style={{ color: brand.secondary, fontWeight: "700" }}>
            {chart.label} · Alto contraste
          </ThemedText>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setChartIndex((i) => i + 1);
          }}
          style={({ pressed }) => [
            styles.switchButton,
            {
              backgroundColor: brand.canvas,
              borderColor: brand.border,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <ThemedText variant="caption" style={{ color: brand.primary, fontWeight: "600" }}>
            Cambiar lámina
          </ThemedText>
        </Pressable>
      </View>

      <View style={styles.chartBody}>
        {chart.rows.map((row, idx) => (
          <ThemedText
            key={idx}
            variant="body"
            style={[
              styles.letterRow,
              {
                color: brand.textPrimary,
                fontSize: row.size,
                lineHeight: Math.round(row.size * 1.32),
                letterSpacing: row.tracking,
              },
            ]}
          >
            {row.text}
          </ThemedText>
        ))}
      </View>

      <ThemedText variant="caption" style={{ color: brand.textSecondary, textAlign: "center" }}>
        Enfocá las filas más pequeñas manteniendo una postura cómoda.
      </ThemedText>
    </View>
  );
}

function SharpSymbolsStimulus({ highlighted }: { highlighted?: boolean }) {
  const brand = useBrandColors();
  const [chartIndex, setChartIndex] = useState(0);
  const chart = SYMBOL_CHARTS[chartIndex % SYMBOL_CHARTS.length];

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: brand.surface,
          borderColor: highlighted ? brand.secondary : brand.border,
          borderWidth: highlighted ? 2 : 1,
          boxShadow: shadows.card,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={[styles.badge, { backgroundColor: brand.secondarySoft }]}>
          <ThemedText variant="caption" style={{ color: brand.secondary, fontWeight: "700" }}>
            {chart.label} · Anillos de precisión
          </ThemedText>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setChartIndex((i) => i + 1);
          }}
          style={({ pressed }) => [
            styles.switchButton,
            {
              backgroundColor: brand.canvas,
              borderColor: brand.border,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <ThemedText variant="caption" style={{ color: brand.primary, fontWeight: "600" }}>
            Cambiar patrón
          </ThemedText>
        </Pressable>
      </View>

      <View style={styles.chartBody}>
        {chart.rows.map((row, rowIdx) => (
          <View key={rowIdx} style={styles.symbolRow}>
            {row.items.map((dir, itemIdx) => (
              <LandoltRing
                key={itemIdx}
                size={row.size}
                stroke={row.stroke}
                direction={dir}
                inkColor={brand.textPrimary}
                cutoutColor={brand.surface}
              />
            ))}
          </View>
        ))}
      </View>

      <ThemedText variant="caption" style={{ color: brand.textSecondary, textAlign: "center" }}>
        Observá hacia qué lado está la abertura de cada anillo más pequeño.
      </ThemedText>
    </View>
  );
}

function LandoltRing({
  size,
  stroke,
  direction,
  inkColor,
  cutoutColor,
}: {
  size: number;
  stroke: number;
  direction: OpeningDirection;
  inkColor: string;
  cutoutColor: string;
}) {
  const gapSize = Math.max(4, Math.round(stroke * 1.35));
  const gapOffset = Math.round((size - gapSize) / 2);

  const gapPosition =
    direction === "right"
      ? { right: -1, top: gapOffset, width: stroke + 2, height: gapSize }
      : direction === "left"
        ? { left: -1, top: gapOffset, width: stroke + 2, height: gapSize }
        : direction === "top"
          ? { top: -1, left: gapOffset, width: gapSize, height: stroke + 2 }
          : { bottom: -1, left: gapOffset, width: gapSize, height: stroke + 2 };

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: stroke,
        borderColor: inkColor,
        position: "relative",
      }}
    >
      <View
        style={[
          {
            position: "absolute",
            backgroundColor: cutoutColor,
          },
          gapPosition,
        ]}
      />
    </View>
  );
}

function SharpReadingStimulus({
  ageYears,
  highlighted,
}: {
  ageYears: number;
  highlighted?: boolean;
}) {
  const brand = useBrandColors();
  const passages = ageYears <= 12 ? SHARP_READING_KIDS : SHARP_READING_TEENS;
  const [index, setIndex] = useState(0);
  const current = passages[index % passages.length];

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: brand.surface,
          borderColor: highlighted ? brand.secondary : brand.border,
          borderWidth: highlighted ? 2 : 1,
          boxShadow: shadows.card,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={[styles.badge, { backgroundColor: brand.secondarySoft }]}>
          <ThemedText variant="caption" style={{ color: brand.secondary, fontWeight: "700" }}>
            {current.topic}
          </ThemedText>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setIndex((i) => i + 1);
          }}
          style={({ pressed }) => [
            styles.switchButton,
            {
              backgroundColor: brand.canvas,
              borderColor: brand.border,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <ThemedText variant="caption" style={{ color: brand.primary, fontWeight: "600" }}>
            Otro texto
          </ThemedText>
        </Pressable>
      </View>

      <View style={styles.readingBody}>
        <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
          {current.title}
        </ThemedText>
        <ThemedText variant="body" style={[styles.readingText, { color: brand.textPrimary }]}>
          {current.body}
        </ThemedText>
      </View>

      <ThemedText variant="caption" style={{ color: brand.textSecondary, textAlign: "center" }}>
        Leé con calma y prestá atención a los bordes de cada letra.
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    padding: spacing.mdLg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  badge: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
  },
  switchButton: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    minHeight: 34,
    justifyContent: "center",
  },
  chartBody: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.smMd,
  },
  letterRow: {
    fontWeight: "700",
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  symbolRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
  },
  readingBody: {
    flex: 1,
    justifyContent: "center",
    gap: spacing.smMd,
  },
  readingText: {
    fontSize: 16,
    lineHeight: 25,
  },
});
