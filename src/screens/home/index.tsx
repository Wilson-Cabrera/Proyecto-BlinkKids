import * as Haptics from "expo-haptics";
import { Link, router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppIcon } from "@/components/app-icon";
import { Button } from "@/components/button";
import { ThemedText } from "@/components/themed-text";
import { formatVisionCorrection } from "@/core/profile-context";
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
  const now = new Date();
  const diffDays = Math.floor(
    (new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() -
      new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()) /
      86_400_000,
  );
  if (diffDays === 0) return "Hoy";
  if (diffDays === 1) return "Ayer";
  return date.toLocaleDateString("es-AR", { day: "2-digit", month: "short" });
}

export function HomeScreen() {
  const brand = useBrandColors();
  const { db, isReady, profiles, activeProfile, researchSettings, selectActiveProfile } =
    useDatabase();
  const [latestSession, setLatestSession] = useState<SessionListItem | null>(null);
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);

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

  const handleSelectProfile = async (profileId: string) => {
    Haptics.selectionAsync().catch(() => {});
    setProfileSheetOpen(false);
    if (profileId !== activeProfile?.id) {
      await selectActiveProfile(profileId);
    }
  };

  return (
    <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: brand.canvas }]}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Clean single-row header: warm greeting + compact profile switcher pill */}
        <View style={styles.header}>
          <ThemedText
            variant="title"
            style={[styles.greetingTitle, { color: brand.textPrimary }]}
            numberOfLines={1}
          >
            {activeProfile ? `Hola, ${activeProfile.code}` : "Hola"}
          </ThemedText>

          {activeProfile ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Cambiar perfil activo: ${activeProfile.code}, ${activeProfile.ageYears} años`}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setProfileSheetOpen(true);
              }}
              style={({ pressed }) => [
                styles.profilePill,
                {
                  backgroundColor: brand.surfaceMuted,
                  opacity: pressed ? 0.78 : 1,
                },
              ]}
              testID="home-profile-switcher"
            >
              <View style={[styles.profilePillAvatar, { backgroundColor: brand.primarySoft }]}>
                <AppIcon name="user" size={14} color={brand.primary} />
              </View>
              <ThemedText
                variant="caption"
                style={{ color: brand.textPrimary, fontWeight: "600" }}
                numberOfLines={1}
              >
                {activeProfile.code} · {activeProfile.ageYears} años
              </ThemedText>
              <AppIcon name="chevronDown" size={13} color={brand.textSecondary} />
            </Pressable>
          ) : null}
        </View>

        {/* First-time empty profile prompt if user skipped onboarding */}
        {isReady && !activeProfile ? (
          <View
            style={[
              styles.evalCard,
              { backgroundColor: brand.surface, boxShadow: shadows.card },
            ]}
          >
            <View style={styles.cardTopRow}>
              <View style={[styles.emblemBox, { backgroundColor: brand.primarySoft }]}>
                <AppIcon name="user" size={22} color={brand.primary} />
              </View>
              <View style={styles.cardCopy}>
                <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
                  Creá tu primer perfil
                </ThemedText>
                <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
                  Agregá un nombre o apodo para guardar cada prueba en este teléfono.
                </ThemedText>
              </View>
            </View>
            <Link href="/profile-form" asChild>
              <Button title="Crear perfil" variant="primary" testID="home-create-first-profile" />
            </Link>
          </View>
        ) : null}

        {/* Above the fold: 2 eye evaluations visually differentiated by official brand roles */}
        <View style={styles.cardsStack}>
          {/* Module 1 — Análisis del Parpadeo (Azul Eléctrico #174FF8 + Deep Navy / Cyan emblem) */}
          <View
            style={[
              styles.evalCard,
              { backgroundColor: brand.surface, boxShadow: shadows.card },
            ]}
          >
            <View style={styles.cardTopRow}>
              <View style={[styles.emblemBox, { backgroundColor: brand.primaryDeep }]}>
                <AppIcon name="eye" size={23} color={brand.accentCyan} />
              </View>
              <View style={styles.cardCopy}>
                <ThemedText variant="headline" style={[styles.cardTitle, { color: brand.textPrimary }]}>
                  Análisis del Parpadeo
                </ThemedText>
                <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
                  Medí tu ritmo de parpadeo en {blinkDurationLabel}.
                </ThemedText>
              </View>
            </View>

            <Link href="/test/blink-analysis" asChild>
              <Button
                title="Abrir cámara"
                icon="camera"
                variant="primary"
                size="md"
                testID="home-start-blink-analysis"
              />
            </Link>
          </View>

          {/* Module 2 — Visual Stability Test (Violeta Intenso #682BED) */}
          <View
            style={[
              styles.evalCard,
              { backgroundColor: brand.surface, boxShadow: shadows.card },
            ]}
          >
            <View style={styles.cardTopRow}>
              <View style={[styles.emblemBox, { backgroundColor: brand.secondarySoft }]}>
                <AppIcon name="target" size={23} color={brand.secondary} />
              </View>
              <View style={styles.cardCopy}>
                <ThemedText variant="headline" style={[styles.cardTitle, { color: brand.textPrimary }]}>
                  Visual Stability Test
                </ThemedText>
                <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
                  Detectá si la vista se nubla y aclara al parpadear.
                </ThemedText>
              </View>
            </View>

            <Link href="/test/visual-stability" asChild>
              <Button
                title="Abrir cámara"
                icon="camera"
                variant="secondarySolid"
                size="md"
                testID="home-start-stability-test"
              />
            </Link>
          </View>
        </View>

        {/* Compact recent activity row */}
        {latestSession ? <LatestSessionRow session={latestSession} /> : null}
      </ScrollView>

      {/* Lightweight Profile Switcher Bottom Sheet */}
      <Modal
        visible={profileSheetOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setProfileSheetOpen(false)}
      >
        <View style={styles.sheetRoot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar selector de perfiles"
            onPress={() => setProfileSheetOpen(false)}
            style={styles.sheetBackdrop}
          />
          <SafeAreaView
            edges={["bottom"]}
            style={[styles.sheetContainer, { backgroundColor: brand.surface }]}
          >
            <View style={[styles.dragHandle, { backgroundColor: brand.border }]} />
            <View style={styles.sheetHeader}>
              <ThemedText variant="title" style={{ color: brand.textPrimary }}>
                Perfiles en casa
              </ThemedText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar"
                onPress={() => setProfileSheetOpen(false)}
                style={({ pressed }) => [
                  styles.sheetCloseBtn,
                  { backgroundColor: brand.surfaceMuted, opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <AppIcon name="close" size={16} color={brand.textPrimary} />
              </Pressable>
            </View>

            <View style={styles.sheetList}>
              {profiles.map((profile) => {
                const isSelected = profile.id === activeProfile?.id;
                return (
                  <Pressable
                    key={profile.id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: isSelected }}
                    onPress={() => handleSelectProfile(profile.id)}
                    style={({ pressed }) => [
                      styles.sheetProfileRow,
                      {
                        backgroundColor: isSelected ? brand.primarySoft : brand.canvas,
                        opacity: pressed ? 0.82 : 1,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.sheetAvatar,
                        { backgroundColor: isSelected ? brand.primary : brand.surface },
                      ]}
                    >
                      <ThemedText
                        variant="subhead"
                        style={{
                          color: isSelected ? brand.onPrimary : brand.textPrimary,
                          fontWeight: "700",
                        }}
                      >
                        {profile.code.slice(0, 2).toUpperCase()}
                      </ThemedText>
                    </View>
                    <View style={styles.sheetProfileInfo}>
                      <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
                        {profile.code}
                      </ThemedText>
                      <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                        {profile.ageYears} años ·{" "}
                        {formatVisionCorrection(
                          profile.visionCorrection,
                          profile.wearsGlasses,
                          true,
                        )}
                      </ThemedText>
                    </View>
                    {isSelected ? (
                      <View style={[styles.checkCircle, { backgroundColor: brand.primary }]}>
                        <AppIcon name="check" size={13} color={brand.onPrimary} />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>

            <Button
              title="+ Agregar otro perfil"
              variant="secondary"
              size="md"
              onPress={() => {
                setProfileSheetOpen(false);
                router.push("/profile-form");
              }}
            />
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function LatestSessionRow({ session }: { session: SessionListItem }) {
  const brand = useBrandColors();
  const isStability = session.sessionType === "visual_stability";
  const accent = isStability ? brand.secondary : brand.primary;

  const metricText =
    isStability && session.stabilitySummary
      ? `${session.stabilitySummary.episodesCount} ${session.stabilitySummary.episodesCount === 1 ? "episodio" : "episodios"}`
      : `${Math.round(session.blinkSummary.completePct)}% completos`;

  return (
    <Link href={{ pathname: "/session/[id]", params: { id: session.id } }} asChild>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
        }}
        style={({ pressed }) => [
          styles.recentRow,
          {
            backgroundColor: brand.surfaceMuted,
            opacity: pressed ? 0.78 : 1,
          },
        ]}
      >
        <View style={styles.recentLeft}>
          <View style={[styles.recentDot, { backgroundColor: accent }]}>
            <AppIcon name="check" size={12} color={brand.onPrimary} />
          </View>
          <ThemedText
            variant="subhead"
            style={[styles.tabularText, { color: brand.textPrimary, fontWeight: "500", flex: 1 }]}
            numberOfLines={1}
          >
            Última prueba · {formatShortDate(session.startedAtIso)} · {metricText}
          </ThemedText>
        </View>
        <AppIcon name="chevron" size={15} color={brand.textSecondary} />
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.mdLg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.smMd,
  },
  greetingTitle: {
    flex: 1,
    fontSize: 26,
    lineHeight: 32,
  },
  profilePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingVertical: 6,
    paddingLeft: 8,
    paddingRight: 12,
    borderRadius: radius.full,
    maxWidth: "56%",
  },
  profilePillAvatar: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  cardsStack: {
    gap: spacing.md,
  },
  evalCard: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    gap: spacing.mdLg,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  emblemBox: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  cardCopy: {
    flex: 1,
    gap: 4,
  },
  cardTitle: {
    fontSize: 19,
    lineHeight: 24,
  },
  recentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.smMd,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderCurve: "continuous",
  },
  recentLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.smMd,
  },
  recentDot: {
    width: 22,
    height: 22,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  sheetRoot: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheetBackdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(9, 30, 100, 0.45)",
  },
  sheetContainer: {
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    borderCurve: "continuous",
    paddingHorizontal: spacing.mdLg,
    paddingTop: spacing.smMd,
    paddingBottom: spacing.lg,
    gap: spacing.mdLg,
  },
  dragHandle: {
    width: 40,
    height: 4,
    borderRadius: radius.full,
    alignSelf: "center",
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sheetCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetList: {
    gap: spacing.sm,
  },
  sheetProfileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.smMd,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.smMd,
    borderRadius: radius.lg,
    borderCurve: "continuous",
  },
  sheetAvatar: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetProfileInfo: {
    flex: 1,
    gap: 2,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
});
