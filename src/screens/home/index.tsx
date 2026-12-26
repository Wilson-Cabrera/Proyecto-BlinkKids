import { Link } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppIcon, type AppIconName } from "@/components/app-icon";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/button";
import { ProfileBanner } from "@/components/profile-banner";
import { ThemedText } from "@/components/themed-text";
import { useDatabase } from "@/db";
import { radius, shadows, spacing, useBrandColors } from "@/theme";

function formatDefaultMinutes(sec: number): string {
  if (sec < 60) return `${sec} s`;
  const mins = Math.round(sec / 60);
  return `${mins} min`;
}

export function HomeScreen() {
  const brand = useBrandColors();
  const { activeProfile, researchSettings } = useDatabase();

  const blinkDurationLabel = formatDefaultMinutes(researchSettings.defaultBlinkDurationSec);
  const stabilityDurationLabel = formatDefaultMinutes(researchSettings.defaultStabilityDurationSec);

  return (
    <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: brand.canvas }]}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      >
        {/* Clean compact top brand bar */}
        <View style={styles.topBar}>
          <BrandLogo size="sm" />
          <View
            style={[
              styles.privacyChip,
              { backgroundColor: brand.primarySoft, borderColor: brand.border },
            ]}
          >
            <AppIcon name="shield" size={14} color={brand.primary} />
            <ThemedText variant="caption" style={{ color: brand.primary, fontWeight: "600" }}>
              Sin grabación
            </ThemedText>
          </View>
        </View>

        {/* Personalized warm greeting */}
        <View style={styles.greetingBlock}>
          <ThemedText variant="largeTitle" style={{ color: brand.textPrimary }}>
            {activeProfile ? `Hola, ${activeProfile.code}` : "Bienvenido"}
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
            {activeProfile
              ? "Elegí una evaluación para cuidar tu vista hoy."
              : "Creá tu primer perfil local para empezar a evaluar tu vista."}
          </ThemedText>
        </View>

        <ProfileBanner />

        <View style={styles.evaluationsSection}>
          <ThemedText
            variant="caption"
            style={[styles.sectionEyebrow, { color: brand.textSecondary }]}
          >
            EVALUACIONES DISPONIBLES
          </ThemedText>

          <EvaluationCard
            icon="eye"
            accent={brand.primary}
            accentSoft={brand.primarySoft}
            meta={`${blinkDurationLabel} · Cámara frontal`}
            title="Análisis del Parpadeo"
            description="Calibración guiada y actividad visual relajada mientras medimos frecuencia y parpadeos completos vs. incompletos."
            ctaTitle="Iniciar evaluación"
            href="/test/blink-analysis"
            testID="home-start-blink-analysis"
          />

          <EvaluationCard
            icon="target"
            accent={brand.secondary}
            accentSoft={brand.secondarySoft}
            meta={`${stabilityDurationLabel} · Visión fluctuante`}
            title="Visual Stability Test"
            description="Contanos cuándo se ve borroso y si parpadear te ayuda a recuperar la nitidez al instante."
            ctaTitle="Iniciar prueba"
            href="/test/visual-stability"
            testID="home-start-stability-test"
          />
        </View>

        <View style={styles.footerTrust}>
          <AppIcon name="shield" size={14} color={brand.textSecondary} />
          <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
            Análisis 100% offline · Nunca se graban videos ni fotografías
          </ThemedText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function EvaluationCard({
  icon,
  accent,
  accentSoft,
  meta,
  title,
  description,
  ctaTitle,
  href,
  testID,
}: {
  icon: AppIconName;
  accent: string;
  accentSoft: string;
  meta: string;
  title: string;
  description: string;
  ctaTitle: string;
  href: "/test/blink-analysis" | "/test/visual-stability";
  testID: string;
}) {
  const brand = useBrandColors();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: brand.surface,
          borderColor: brand.border,
          boxShadow: shadows.raised,
        },
      ]}
    >
      <View style={styles.cardHeader}>
        <View style={[styles.iconBadge, { backgroundColor: accentSoft }]}>
          <AppIcon name={icon} size={22} color={accent} />
        </View>
        <View style={[styles.metaPill, { backgroundColor: brand.canvas, borderColor: brand.border }]}>
          <AppIcon name="clock" size={13} color={brand.textSecondary} />
          <ThemedText variant="caption" style={{ color: brand.textSecondary, fontWeight: "600" }}>
            {meta}
          </ThemedText>
        </View>
      </View>

      <View style={styles.cardBody}>
        <ThemedText variant="title" style={{ color: brand.textPrimary }}>
          {title}
        </ThemedText>
        <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
          {description}
        </ThemedText>
      </View>

      <Link href={href} asChild>
        <Button title={ctaTitle} variant="primary" size="md" testID={testID} />
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: spacing.mdLg,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  privacyChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  greetingBlock: {
    gap: spacing.xs,
  },
  evaluationsSection: {
    gap: spacing.md,
  },
  sectionEyebrow: {
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  card: {
    padding: spacing.mdLg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.md,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  iconBadge: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  metaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  cardBody: {
    gap: spacing.xs,
  },
  footerTrust: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingTop: spacing.xs,
  },
});
