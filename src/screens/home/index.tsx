import * as Haptics from "expo-haptics";
import { Link, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppIcon } from "@/components/app-icon";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/button";
import { ProfileBanner } from "@/components/profile-banner";
import { ThemedText } from "@/components/themed-text";
import { listSessionSummaries, type SessionListItem, useDatabase } from "@/db";
import { radius, shadows, spacing, useBrandColors } from "@/theme";

function formatDefaultMinutes(sec: number): string {
  if (sec < 60) return `${sec} s`;
  const mins = Math.round(sec / 60);
  return `${mins} min`;
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("es-AR", { day: "2-digit", month: "short" });
}

export function HomeScreen() {
  const brand = useBrandColors();
  const { db, isReady, activeProfile, researchSettings } = useDatabase();
  const [latestSession, setLatestSession] = useState<SessionListItem | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!isReady || !db || !activeProfile) {
        setLatestSession(null);
        return;
      }
      let cancelled = false;
      listSessionSummaries(db, { profileId: activeProfile.id, limit: 1 })
        .then((rows) => {
          if (!cancelled) {
            setLatestSession(rows[0] ?? null);
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }, [activeProfile, db, isReady]),
  );

  const blinkDurationLabel = formatDefaultMinutes(researchSettings.defaultBlinkDurationSec);
  const stabilityDurationLabel = formatDefaultMinutes(researchSettings.defaultStabilityDurationSec);

  return (
    <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: brand.canvas }]}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      >
        {/* Brand header with calm animated eye emblem + subtle privacy pill */}
        <View style={styles.topBar}>
          <BrandLogo size="sm" animated />
          <View
            style={[
              styles.privacyChip,
              { backgroundColor: brand.surface, borderColor: brand.border },
            ]}
          >
            <AppIcon name="shield" size={13} color={brand.primary} />
            <ThemedText variant="caption" style={{ color: brand.textSecondary, fontWeight: "600" }}>
              100% offline
            </ThemedText>
          </View>
        </View>

        {/* Warm personalized greeting */}
        <View style={styles.greetingBlock}>
          <ThemedText variant="largeTitle" style={{ color: brand.textPrimary }}>
            {activeProfile ? `Hola, ${activeProfile.code}` : "Bienvenido"}
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
            {activeProfile
              ? "Elegí una prueba visual para comenzar hoy."
              : "Creá tu primer perfil local para empezar a evaluar tu vista."}
          </ThemedText>
        </View>

        <ProfileBanner />

        {/* Recent activity glance strip when the active profile has recorded sessions */}
        {latestSession ? <LatestSessionStrip session={latestSession} /> : null}

        {/* Core flagship evaluations — visually distinct by optical function */}
        <View style={styles.evaluationsSection}>
          <ThemedText variant="eyebrow" style={{ color: brand.textSecondary }}>
            Evaluaciones principales
          </ThemedText>

          {/* Module 1 — Signature Deep Teal Hero Card */}
          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: brand.primaryHero,
                boxShadow: shadows.raised,
              },
            ]}
          >
            {/* Subtle optical eyelid rings motif */}
            <View pointerEvents="none" style={styles.heroArtwork}>
              <View style={[styles.heroRingOuter, { borderColor: brand.primaryHeroTint }]} />
              <View style={[styles.heroRingInner, { borderColor: brand.primaryHeroTint }]} />
              <View style={[styles.heroIrisDot, { backgroundColor: brand.primaryHeroTint }]} />
            </View>

            <View style={styles.cardHeader}>
              <View style={[styles.heroMetaPill, { backgroundColor: brand.primaryHeroTint }]}>
                <AppIcon name="eye" size={14} color={brand.onPrimaryHero} />
                <ThemedText
                  variant="caption"
                  style={{ color: brand.onPrimaryHero, fontWeight: "700" }}
                >
                  {blinkDurationLabel} · Cámara frontal
                </ThemedText>
              </View>
            </View>

            <View style={styles.cardBody}>
              <ThemedText variant="title" style={{ color: brand.onPrimaryHero }}>
                Análisis del Parpadeo
              </ThemedText>
              <ThemedText variant="subhead" style={{ color: brand.onPrimaryHeroSubtle }}>
                Calibración guiada y actividad relajada para medir ritmo, duración y parpadeos
                completos vs. incompletos.
              </ThemedText>
            </View>

            <Link href="/test/blink-analysis" asChild>
              <Button
                title="Iniciar evaluación"
                variant="inverted"
                size="md"
                testID="home-start-blink-analysis"
              />
            </Link>
          </View>

          {/* Module 2 — Optical Precision Landolt Card */}
          <View
            style={[
              styles.stabilityCard,
              {
                backgroundColor: brand.surface,
                borderColor: brand.border,
                boxShadow: shadows.card,
              },
            ]}
          >
            {/* Subtle Landolt precision ring motif */}
            <View pointerEvents="none" style={styles.stabilityArtwork}>
              <View style={[styles.landoltOuter, { borderColor: brand.secondarySoft }]}>
                <View style={[styles.landoltGap, { backgroundColor: brand.surface }]} />
                <View style={[styles.landoltInner, { borderColor: brand.secondarySoft }]}>
                  <View style={[styles.landoltInnerGap, { backgroundColor: brand.surface }]} />
                </View>
              </View>
            </View>

            <View style={styles.cardHeader}>
              <View style={[styles.metaPill, { backgroundColor: brand.secondarySoft }]}>
                <AppIcon name="target" size={14} color={brand.secondary} />
                <ThemedText
                  variant="caption"
                  style={{ color: brand.secondary, fontWeight: "700" }}
                >
                  {stabilityDurationLabel} · Visión fluctuante
                </ThemedText>
              </View>
            </View>

            <View style={styles.cardBody}>
              <ThemedText variant="title" style={{ color: brand.textPrimary }}>
                Visual Stability Test
              </ThemedText>
              <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
                Marcá apenas se vea borroso y comprobá si parpadear recupera la nitidez al instante,
                sincronizado con cámara.
              </ThemedText>
            </View>

            <Link href="/test/visual-stability" asChild>
              <Button
                title="Iniciar prueba"
                variant="secondarySolid"
                size="md"
                testID="home-start-stability-test"
              />
            </Link>
          </View>
        </View>

        <View style={styles.footerTrust}>
          <AppIcon name="shield" size={13} color={brand.textSecondary} />
          <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
            Privacidad pediátrica · Nunca se graban videos ni fotografías
          </ThemedText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function LatestSessionStrip({ session }: { session: SessionListItem }) {
  const brand = useBrandColors();
  const isStability = session.sessionType === "visual_stability";
  const accent = isStability ? brand.secondary : brand.primary;
  const accentSoft = isStability ? brand.secondarySoft : brand.primarySoft;

  const summaryText =
    isStability && session.stabilitySummary
      ? `${session.stabilitySummary.episodesCount} ${session.stabilitySummary.episodesCount === 1 ? "episodio" : "episodios"} · ${Math.round(session.blinkSummary.completePct)}% completos`
      : `${session.blinkSummary.blinksPerMin.toFixed(1)} parp./min · ${Math.round(session.blinkSummary.completePct)}% completos`;

  return (
    <Link href={{ pathname: "/session/[id]", params: { id: session.id } }} asChild>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
        }}
        style={({ pressed }) => [
          styles.latestStrip,
          {
            backgroundColor: brand.surface,
            borderColor: brand.border,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        <View style={[styles.latestDot, { backgroundColor: accentSoft }]}>
          <AppIcon name={isStability ? "target" : "eye"} size={15} color={accent} />
        </View>
        <View style={styles.latestTextGroup}>
          <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
            Última sesión · {formatShortDate(session.startedAtIso)}
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
            {summaryText}
          </ThemedText>
        </View>
        <AppIcon name="chevron" size={16} color={brand.textSecondary} />
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: spacing.mdLg,
    paddingBottom: spacing.xl,
    gap: spacing.mdLg,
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
    gap: 4,
    paddingTop: spacing.xs,
  },
  latestStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.smMd,
    paddingVertical: spacing.smMd,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
  },
  latestDot: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  latestTextGroup: {
    flex: 1,
    gap: 1,
  },
  evaluationsSection: {
    gap: spacing.md,
    paddingTop: spacing.xs,
  },
  heroCard: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    gap: spacing.md,
    overflow: "hidden",
    position: "relative",
  },
  heroArtwork: {
    position: "absolute",
    top: -28,
    right: -24,
    width: 148,
    height: 148,
    alignItems: "center",
    justifyContent: "center",
  },
  heroRingOuter: {
    position: "absolute",
    width: 140,
    height: 92,
    borderRadius: 70,
    borderWidth: 2,
  },
  heroRingInner: {
    position: "absolute",
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 2,
  },
  heroIrisDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  stabilityCard: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.md,
    overflow: "hidden",
    position: "relative",
  },
  stabilityArtwork: {
    position: "absolute",
    top: -22,
    right: -18,
    width: 124,
    height: 124,
    alignItems: "center",
    justifyContent: "center",
  },
  landoltOuter: {
    width: 108,
    height: 108,
    borderRadius: 54,
    borderWidth: 12,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  landoltGap: {
    position: "absolute",
    left: -14,
    width: 18,
    height: 22,
  },
  landoltInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 8,
    position: "relative",
  },
  landoltInnerGap: {
    position: "absolute",
    bottom: -10,
    left: 16,
    width: 14,
    height: 14,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  heroMetaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
  },
  metaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
  },
  cardBody: {
    gap: spacing.xs,
    maxWidth: "92%",
  },
  footerTrust: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingTop: spacing.xs,
  },
});
