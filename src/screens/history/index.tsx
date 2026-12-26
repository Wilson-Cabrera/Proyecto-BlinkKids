import * as Haptics from "expo-haptics";
import { Link, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { ThemedText } from "@/components/themed-text";
import { listFullSessions, listSessionSummaries, type SessionListItem, useDatabase } from "@/db";
import { radius, shadows, spacing, useBrandColors } from "@/theme";
import { shareSessionsBulkSummaryCsv } from "@/utils/export-session";

type FilterMode = "active" | "all";

function formatSessionDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("es-AR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) return `${secs} s`;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

export function HistoryScreen() {
  const brand = useBrandColors();
  const { db, isReady, activeProfile, profiles, refreshData } = useDatabase();

  const [filterMode, setFilterMode] = useState<FilterMode>("active");
  const [sessions, setSessions] = useState<SessionListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [exportingBulk, setExportingBulk] = useState(false);

  const loadSessions = useCallback(async () => {
    if (!db) return;
    setLoading(true);
    try {
      const profileId = filterMode === "active" && activeProfile ? activeProfile.id : undefined;
      const rows = await listSessionSummaries(db, { profileId });
      setSessions(rows);
    } finally {
      setLoading(false);
    }
  }, [activeProfile, db, filterMode]);

  useFocusEffect(
    useCallback(() => {
      if (isReady && db) {
        loadSessions().catch(() => {});
      }
    }, [db, isReady, loadSessions]),
  );

  const handleRefresh = useCallback(async () => {
    await refreshData();
    await loadSessions();
  }, [loadSessions, refreshData]);

  const handleExportBulkCsv = useCallback(async () => {
    if (!db || sessions.length === 0) return;
    setExportingBulk(true);
    try {
      Haptics.selectionAsync().catch(() => {});
      const profileId = filterMode === "active" && activeProfile ? activeProfile.id : undefined;
      const scopeLabel = filterMode === "active" && activeProfile ? activeProfile.code : "todos";
      const fullSessions = await listFullSessions(db, { profileId });
      await shareSessionsBulkSummaryCsv(fullSessions, scopeLabel);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "No se pudo exportar el archivo CSV.";
      Alert.alert("Error al exportar", msg);
    } finally {
      setExportingBulk(false);
    }
  }, [activeProfile, db, filterMode, sessions.length]);

  return (
    <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: brand.canvas }]}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={handleRefresh}
            tintColor={brand.primary}
          />
        }
      >
        <View style={styles.header}>
          <ThemedText variant="largeTitle" style={{ color: brand.textPrimary }}>
            Historial
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
            Todas las sesiones quedan guardadas en este dispositivo y listas para compartir o
            exportar.
          </ThemedText>
        </View>

        {profiles.length > 0 ? (
          <View style={styles.filterRow}>
            {activeProfile ? (
              <FilterChip
                label={activeProfile.code}
                selected={filterMode === "active"}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setFilterMode("active");
                }}
              />
            ) : null}
            <FilterChip
              label="Todos los perfiles"
              selected={filterMode === "all" || !activeProfile}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setFilterMode("all");
              }}
            />
          </View>
        ) : null}

        {sessions.length > 0 ? (
          <Button
            title={`Exportar resumen CSV (${sessions.length} ${sessions.length === 1 ? "sesión" : "sesiones"})`}
            variant="secondary"
            loading={exportingBulk}
            disabled={exportingBulk}
            onPress={handleExportBulkCsv}
            testID="history-export-bulk-csv"
          />
        ) : null}

        {sessions.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: brand.surface, borderColor: brand.border, boxShadow: shadows.card },
            ]}
          >
            <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
              Todavía no hay sesiones guardadas
            </ThemedText>
            <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
              {profiles.length === 0
                ? "Creá primero un perfil de paciente para comenzar a registrar evaluaciones."
                : "Cuando completes un Análisis del Parpadeo o un Visual Stability Test, vas a ver acá cada registro y podrás compartir su informe en PDF o exportarlo en CSV."}
            </ThemedText>
            {profiles.length === 0 ? (
              <Link href="/profile-form" asChild>
                <Button title="Crear primer perfil" variant="primary" />
              </Link>
            ) : null}
          </View>
        ) : (
          <View style={styles.list}>
            {sessions.map((session) => (
              <SessionRowCard key={session.id} session={session} />
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function FilterChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const brand = useBrandColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.filterChip,
        {
          backgroundColor: selected ? brand.primary : brand.surface,
          borderColor: selected ? brand.primary : brand.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <ThemedText
        variant="subhead"
        style={{
          color: selected ? brand.onPrimary : brand.textPrimary,
          fontWeight: selected ? "600" : "400",
        }}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
}

function SessionRowCard({ session }: { session: SessionListItem }) {
  const brand = useBrandColors();
  const isStability = session.sessionType === "visual_stability";
  const typeLabel = isStability ? "Visual Stability Test" : "Análisis del Parpadeo";

  return (
    <Link href={{ pathname: "/session/[id]", params: { id: session.id } }} asChild>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
        }}
        style={({ pressed }) => [
          styles.sessionCard,
          {
            backgroundColor: brand.surface,
            borderColor: brand.border,
            boxShadow: shadows.card,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <View style={styles.sessionTopRow}>
          <View
            style={[
              styles.typeBadge,
              { backgroundColor: isStability ? brand.secondarySoft : brand.primarySoft },
            ]}
          >
            <ThemedText
              variant="caption"
              style={{
                color: isStability ? brand.secondary : brand.primary,
                fontWeight: "600",
              }}
            >
              {typeLabel}
            </ThemedText>
          </View>
          <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
            {formatSessionDate(session.startedAtIso)}
          </ThemedText>
        </View>

        <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
          {session.profileCode} · {formatDuration(session.actualDurationMs)}
        </ThemedText>

        <View style={styles.metricsRow}>
          <MiniStat label="Parpadeos" value={String(session.blinkSummary.totalBlinks)} />
          <MiniStat label="Completos" value={`${Math.round(session.blinkSummary.completePct)}%`} />
          <MiniStat label="Parp./min" value={session.blinkSummary.blinksPerMin.toFixed(1)} />
          {isStability && session.stabilitySummary ? (
            <MiniStat label="Episodios" value={String(session.stabilitySummary.episodesCount)} />
          ) : null}
        </View>

        <View style={styles.sessionFooterRow}>
          {session.blinkSummary.lowQualityWarning ? (
            <View style={[styles.warningPill, { backgroundColor: brand.warningSoft }]}>
              <ThemedText variant="caption" style={{ color: brand.warning }}>
                Señal baja ({Math.round(session.blinkSummary.trackingValidRatio * 100)}%)
              </ThemedText>
            </View>
          ) : (
            <View />
          )}
          <ThemedText variant="caption" style={{ color: brand.primary, fontWeight: "600" }}>
            Ver detalle y exportar →
          </ThemedText>
        </View>
      </Pressable>
    </Link>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  const brand = useBrandColors();
  return (
    <View style={[styles.miniStat, { backgroundColor: brand.canvas }]}>
      <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
        {value}
      </ThemedText>
      <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
        {label}
      </ThemedText>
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
  header: {
    gap: spacing.xs,
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  filterChip: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    minHeight: 38,
    justifyContent: "center",
  },
  emptyCard: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.smMd,
  },
  list: {
    gap: spacing.md,
  },
  sessionCard: {
    padding: spacing.md,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.smMd,
  },
  sessionTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  typeBadge: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
  },
  metricsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  miniStat: {
    flexGrow: 1,
    flexBasis: "22%",
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderCurve: "continuous",
    alignItems: "center",
    gap: 2,
  },
  sessionFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  warningPill: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.md,
    borderCurve: "continuous",
    alignSelf: "flex-start",
  },
});
