import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { SessionTimelineChart } from "@/components/session-timeline-chart";
import { ThemedText } from "@/components/themed-text";
import {
  type BlinkEvent,
  buildSynchronizedTimeline,
  type SessionRecord,
  type TimelineEntry,
} from "@/core";
import { deleteSession, getSessionById, useDatabase } from "@/db";
import { radius, shadows, spacing, useBrandColors } from "@/theme";
import {
  shareSessionPdfReport,
  shareSessionSummaryCsv,
  shareSessionTimelineCsv,
} from "@/utils/export-session";

type ViewMode = "family" | "clinical";
type ExportKind = "pdf" | "summary_csv" | "timeline_csv" | null;

const STIMULUS_LABELS: Record<string, string> = {
  reading_discovery: "Lectura curiosa",
  calm_orbit: "Seguimiento visual",
  sharp_letters: "Letras de precisión",
  sharp_symbols: "Símbolos y figuras",
  sharp_reading: "Lectura sostenida",
};

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("es-AR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins === 0) return `${secs} s`;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

function formatRelativeClock(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const rem = totalSec - mins * 60;
  return `${mins}:${rem < 10 ? "0" : ""}${rem.toFixed(1)}`;
}

function formatMsOrSec(ms: number | null): string {
  if (ms === null) return "—";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(1)} s`;
}

function getMsSinceLastCompleteBlink(blinkEvents: BlinkEvent[], targetMs: number): number | null {
  let latestEndMs: number | null = null;
  for (const ev of blinkEvents) {
    if (ev.classification === "complete" && ev.endMs <= targetMs) {
      latestEndMs = ev.endMs;
    }
  }
  if (latestEndMs === null) return null;
  return Math.max(0, targetMs - latestEndMs);
}

function buildFamilySummaryCopy(session: SessionRecord): { title: string; body: string } {
  const b = session.blinkSummary;
  const st = session.stabilitySummary;

  if (b.lowQualityWarning) {
    return {
      title: "Sesión registrada con poca señal facial",
      body: `La cámara pudo seguir los ojos durante el ${Math.round(b.trackingValidRatio * 100)}% del tiempo. Para llevar resultados más precisos a consulta, probá repetir en un lugar bien iluminado y mirando de frente.`,
    };
  }

  if (session.sessionType === "visual_stability" && st) {
    if (st.episodesCount === 0) {
      return {
        title: "Visión estable durante toda la prueba",
        body: `No se reportaron episodios de visión borrosa. En paralelo se registraron ${b.totalBlinks} parpadeos (${Math.round(b.completePct)}% completos).`,
      };
    }

    const improvedPct = Math.round(st.improvedAfterBlinkPct ?? 0);
    return {
      title: `${st.episodesCount} ${st.episodesCount === 1 ? "episodio" : "episodios"} de visión fluctuante`,
      body: `En el ${improvedPct}% de los episodios la nitidez mejoró después de parpadear (recuperación promedio de ${formatMsOrSec(st.meanRecoveryMs)}). Podés compartir estos datos con tu oftalmólogo.`,
    };
  }

  if (b.totalBlinks === 0) {
    return {
      title: "Sin parpadeos registrados",
      body: "No se detectaron parpadeos durante esta prueba. Si creés que fue un problema de encuadre o anteojos, podés repetir la calibración guiada.",
    };
  }

  return {
    title: `${Math.round(b.completePct)}% de parpadeos completos`,
    body: `Se registraron ${b.totalBlinks} parpadeos en total (ritmo aproximado de ${b.blinksPerMin.toFixed(1)} por minuto). Mantener parpadeos completos ayuda a renovar la película lagrimal frente a pantallas.`,
  };
}

function getTimelineEventLabel(kind: TimelineEntry["kind"]): string {
  switch (kind) {
    case "blink_complete":
      return "Parpadeo completo";
    case "blink_incomplete":
      return "Parpadeo incompleto";
    case "blur_reported":
      return "Borrosidad reportada";
    case "blink_prompt":
      return "Indicación de parpadeo";
    case "clarity_recovered":
      return "Recuperó nitidez";
    case "clarity_not_recovered":
      return "Siguió borroso";
  }
}

export function SessionDetailScreen() {
  const brand = useBrandColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { db, isReady, refreshData } = useDatabase();

  const [session, setSession] = useState<SessionRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>("family");
  const [exporting, setExporting] = useState<ExportKind>(null);
  const [researchExportExpanded, setResearchExportExpanded] = useState(false);
  const [showAllEvents, setShowAllEvents] = useState(false);

  const loadSession = useCallback(async () => {
    if (!db || !id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const record = await getSessionById(db, id);
      setSession(record);
    } finally {
      setLoading(false);
    }
  }, [db, id]);

  useEffect(() => {
    if (isReady && db) {
      loadSession().catch(() => setLoading(false));
    }
  }, [db, isReady, loadSession]);

  const timeline = useMemo(() => {
    if (!session) return [];
    return buildSynchronizedTimeline(session.blinkEvents, session.stabilityEpisodes);
  }, [session]);

  const runExport = useCallback(async (kind: Exclude<ExportKind, null>, action: () => Promise<void>) => {
    setExporting(kind);
    try {
      Haptics.selectionAsync().catch(() => {});
      await action();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "No se pudo exportar el archivo.";
      Alert.alert("Error al exportar", msg);
    } finally {
      setExporting(null);
    }
  }, []);

  const handleDelete = useCallback(() => {
    if (!db || !session) return;
    Alert.alert(
      "Eliminar sesión",
      `Se borrará permanentemente este registro de ${session.profileCode} y todos sus eventos sincronizados.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            await deleteSession(db, session.id);
            await refreshData();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
            router.back();
          },
        },
      ],
    );
  }, [db, refreshData, session]);

  if (loading) {
    return (
      <SafeAreaView edges={["bottom"]} style={[styles.safeArea, { backgroundColor: brand.canvas }]}>
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={brand.primary} />
          <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
            Cargando datos de la sesión...
          </ThemedText>
        </View>
      </SafeAreaView>
    );
  }

  if (!session) {
    return (
      <SafeAreaView edges={["bottom"]} style={[styles.safeArea, { backgroundColor: brand.canvas }]}>
        <View style={styles.centerBox}>
          <View
            style={[
              styles.card,
              { backgroundColor: brand.surface, borderColor: brand.border, boxShadow: shadows.card },
            ]}
          >
            <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
              No encontramos esta sesión
            </ThemedText>
            <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
              Es posible que haya sido eliminada de este dispositivo.
            </ThemedText>
            <Button title="Volver" variant="primary" onPress={() => router.back()} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const isStability = session.sessionType === "visual_stability";
  const typeLabel = isStability ? "Visual Stability Test" : "Análisis del Parpadeo";
  const stimulusLabel = STIMULUS_LABELS[session.stimulusId] ?? session.stimulusId;
  const familyCopy = buildFamilySummaryCopy(session);
  const visibleEvents = showAllEvents ? timeline : timeline.slice(0, 15);

  return (
    <SafeAreaView edges={["bottom"]} style={[styles.safeArea, { backgroundColor: brand.canvas }]}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Header metadata card */}
        <View
          style={[
            styles.card,
            { backgroundColor: brand.surface, borderColor: brand.border, boxShadow: shadows.card },
          ]}
        >
          <View style={styles.headerTopRow}>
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
                  fontWeight: "700",
                }}
              >
                {typeLabel}
              </ThemedText>
            </View>
            <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
              {formatDateTime(session.startedAtIso)}
            </ThemedText>
          </View>

          <ThemedText variant="title" style={{ color: brand.textPrimary }}>
            {session.profileCode} · {formatDuration(session.actualDurationMs)}
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
            {session.profileAgeYears} años
            {session.profileWearsGlasses ? " · usa anteojos" : ""} · Estímulo: {stimulusLabel}
          </ThemedText>

          {session.blinkSummary.lowQualityWarning ? (
            <View style={[styles.warningBox, { backgroundColor: brand.warningSoft }]}>
              <ThemedText variant="caption" style={{ color: brand.warning, fontWeight: "600" }}>
                Calidad de señal facial baja ({Math.round(session.blinkSummary.trackingValidRatio * 100)}
                % tracking válido). Conviene interpretar con cautela en uso clínico.
              </ThemedText>
            </View>
          ) : null}
        </View>

        {/* Family / Clinical segmented switch */}
        <View
          style={[
            styles.segmentedBar,
            { backgroundColor: brand.surface, borderColor: brand.border },
          ]}
        >
          <SegmentTab
            label="Resumen familiar"
            selected={viewMode === "family"}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setViewMode("family");
            }}
          />
          <SegmentTab
            label="Vista clínica"
            selected={viewMode === "clinical"}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setViewMode("clinical");
            }}
          />
        </View>

        {viewMode === "family" ? (
          <>
            <View
              style={[
                styles.calloutCard,
                {
                  backgroundColor: isStability ? brand.secondarySoft : brand.primarySoft,
                  borderColor: brand.border,
                },
              ]}
            >
              <ThemedText
                variant="headline"
                style={{ color: isStability ? brand.secondary : brand.primary }}
              >
                {familyCopy.title}
              </ThemedText>
              <ThemedText variant="subhead" style={{ color: brand.textPrimary }}>
                {familyCopy.body}
              </ThemedText>
            </View>

            {isStability && session.stabilitySummary ? (
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: brand.surface,
                    borderColor: brand.border,
                    boxShadow: shadows.card,
                  },
                ]}
              >
                <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
                  Estabilidad visual
                </ThemedText>
                <View style={styles.metricsGrid}>
                  <MetricTile
                    label="Episodios"
                    value={String(session.stabilitySummary.episodesCount)}
                    accent={brand.secondary}
                  />
                  <MetricTile
                    label="1ª borrosidad"
                    value={formatMsOrSec(session.stabilitySummary.timeToFirstBlurMs)}
                    accent={brand.textPrimary}
                  />
                  <MetricTile
                    label="Mejoraron al parpadear"
                    value={
                      session.stabilitySummary.improvedAfterBlinkPct !== null
                        ? `${Math.round(session.stabilitySummary.improvedAfterBlinkPct)}%`
                        : "—"
                    }
                    accent={brand.success}
                  />
                  <MetricTile
                    label="Recuperación media"
                    value={formatMsOrSec(session.stabilitySummary.meanRecoveryMs)}
                    accent={brand.primary}
                  />
                </View>
              </View>
            ) : null}

            <View
              style={[
                styles.card,
                {
                  backgroundColor: brand.surface,
                  borderColor: brand.border,
                  boxShadow: shadows.card,
                },
              ]}
            >
              <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
                Parpadeo en pantalla
              </ThemedText>
              <View style={styles.metricsGrid}>
                <MetricTile
                  label="Parpadeos totales"
                  value={String(session.blinkSummary.totalBlinks)}
                  accent={brand.textPrimary}
                />
                <MetricTile
                  label="Ritmo (parp./min)"
                  value={session.blinkSummary.blinksPerMin.toFixed(1)}
                  accent={brand.primary}
                />
                <MetricTile
                  label="Completos"
                  value={`${session.blinkSummary.completeBlinks} (${Math.round(session.blinkSummary.completePct)}%)`}
                  accent={brand.success}
                />
                <MetricTile
                  label="Incompletos"
                  value={`${session.blinkSummary.incompleteBlinks} (${Math.round(session.blinkSummary.incompletePct)}%)`}
                  accent={brand.warning}
                />
              </View>
            </View>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: brand.surface,
                  borderColor: brand.border,
                  boxShadow: shadows.card,
                },
              ]}
            >
              <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
                Compartir resultados
              </ThemedText>
              <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
                Generá un informe clínico en PDF con gráfico de parpadeo listo para enviar a tu
                oftalmólogo o archivar en tu historia clínica.
              </ThemedText>
              <Button
                title="Compartir informe clínico (PDF)"
                variant="primary"
                size="lg"
                loading={exporting === "pdf"}
                disabled={exporting !== null}
                onPress={() => runExport("pdf", () => shareSessionPdfReport(session))}
                testID="session-share-pdf-family"
              />
              <Button
                title="Ver vista clínica detallada"
                variant="ghost"
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setViewMode("clinical");
                }}
              />
            </View>
          </>
        ) : (
          <>
            {/* Clinical synchronized visual timeline */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: brand.surface,
                  borderColor: brand.border,
                  boxShadow: shadows.card,
                },
              ]}
            >
              <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
                Línea temporal sincronizada
              </ThemedText>
              <SessionTimelineChart
                durationMs={session.actualDurationMs}
                blinkEvents={session.blinkEvents}
                stabilityEpisodes={session.stabilityEpisodes}
                showStabilityTrack={isStability || session.stabilityEpisodes.length > 0}
              />
            </View>

            {/* Clinical & Research export card */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: brand.surface,
                  borderColor: brand.primary,
                  boxShadow: shadows.raised,
                },
              ]}
            >
              <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
                Informe y exportación
              </ThemedText>
              <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                Informe A4 en PDF para historia clínica. Sin video ni fotografías del paciente.
              </ThemedText>

              <Button
                title="Exportar Informe Clínico (PDF)"
                variant="primary"
                size="lg"
                loading={exporting === "pdf"}
                disabled={exporting !== null}
                onPress={() => runExport("pdf", () => shareSessionPdfReport(session))}
                testID="session-export-pdf"
              />

              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: researchExportExpanded }}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setResearchExportExpanded((prev) => !prev);
                }}
                style={({ pressed }) => [
                  styles.researchToggle,
                  {
                    backgroundColor: brand.canvas,
                    borderColor: brand.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
                testID="session-toggle-research-export"
              >
                <View style={styles.researchToggleText}>
                  <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "600" }}>
                    Exportación para investigación (CSV)
                  </ThemedText>
                  <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                    Planillas compatibles con Excel, R y SPSS
                  </ThemedText>
                </View>
                <ThemedText variant="caption" style={{ color: brand.primary, fontWeight: "700" }}>
                  {researchExportExpanded ? "Ocultar" : "Mostrar"}
                </ThemedText>
              </Pressable>

              {researchExportExpanded ? (
                <View style={styles.researchDrawer}>
                  <View style={styles.researchOption}>
                    <Button
                      title="Tabla resumen (CSV — Excel)"
                      variant="secondary"
                      loading={exporting === "summary_csv"}
                      disabled={exporting !== null}
                      onPress={() =>
                        runExport("summary_csv", () => shareSessionSummaryCsv(session))
                      }
                      testID="session-export-summary-csv"
                    />
                    <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                      1 fila con los resultados totales de la sesión para comparar pacientes.
                    </ThemedText>
                  </View>

                  <View style={styles.researchOption}>
                    <Button
                      title="Eventos segundo a segundo (CSV)"
                      variant="ghost"
                      loading={exporting === "timeline_csv"}
                      disabled={exporting !== null}
                      onPress={() =>
                        runExport("timeline_csv", () => shareSessionTimelineCsv(session))
                      }
                      testID="session-export-timeline-csv"
                    />
                    <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                      Cada parpadeo y episodio de borrosidad sincronizados en milisegundos.
                    </ThemedText>
                  </View>
                </View>
              ) : null}
            </View>

            {/* Clinical blink metrics */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: brand.surface,
                  borderColor: brand.border,
                  boxShadow: shadows.card,
                },
              ]}
            >
              <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
                Indicadores de parpadeo y calidad
              </ThemedText>
              <DataRow label="Total de parpadeos" value={String(session.blinkSummary.totalBlinks)} />
              <DataRow
                label="Frecuencia efectiva"
                value={`${session.blinkSummary.blinksPerMin.toFixed(2)} parp./min`}
              />
              <DataRow
                label="Completos"
                value={`${session.blinkSummary.completeBlinks} (${session.blinkSummary.completePct.toFixed(1)}%)`}
              />
              <DataRow
                label="Incompletos"
                value={`${session.blinkSummary.incompleteBlinks} (${session.blinkSummary.incompletePct.toFixed(1)}%)`}
              />
              <DataRow
                label="Duración media / mediana"
                value={`${session.blinkSummary.meanDurationMs ?? "—"} ms / ${session.blinkSummary.medianDurationMs ?? "—"} ms`}
              />
              <DataRow
                label="Cierres prolongados (> 1 s)"
                value={String(session.blinkSummary.prolongedClosuresCount)}
              />
              <DataRow
                label="Tracking facial válido"
                value={`${Math.round(session.blinkSummary.trackingValidRatio * 100)}% (${formatDuration(session.blinkSummary.trackedDurationMs)})`}
              />
              <DataRow label="FPS promedio" value={`${session.avgFps.toFixed(1)} FPS`} />
              <DataRow
                label="Dispositivo"
                value={
                  session.deviceModel
                    ? `${session.devicePlatform} · ${session.deviceModel}`
                    : session.devicePlatform
                }
              />
            </View>

            {/* Objective vs Subjective episodes detail */}
            {isStability && session.stabilitySummary ? (
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: brand.surface,
                    borderColor: brand.border,
                    boxShadow: shadows.card,
                  },
                ]}
              >
                <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
                  Cruce objetivo–subjetivo (Visión Fluctuante)
                </ThemedText>

                <DataRow
                  label="Tiempo hasta 1ª borrosidad"
                  value={formatMsOrSec(session.stabilitySummary.timeToFirstBlurMs)}
                />
                <DataRow
                  label="Episodios totales"
                  value={String(session.stabilitySummary.episodesCount)}
                />
                <DataRow
                  label="Mejoraron tras parpadear"
                  value={
                    session.stabilitySummary.improvedAfterBlinkPct !== null
                      ? `${session.stabilitySummary.improvedEpisodesCount}/${session.stabilitySummary.episodesCount} (${session.stabilitySummary.improvedAfterBlinkPct.toFixed(1)}%)`
                      : "—"
                  }
                />
                <DataRow
                  label="Recuperación media / mediana"
                  value={`${formatMsOrSec(session.stabilitySummary.meanRecoveryMs)} / ${formatMsOrSec(session.stabilitySummary.medianRecoveryMs)}`}
                />

                {session.stabilityEpisodes.length > 0 ? (
                  <View style={styles.episodesList}>
                    {session.stabilityEpisodes.map((ep) => {
                      const sinceCompleteMs = getMsSinceLastCompleteBlink(
                        session.blinkEvents,
                        ep.blurReportedMs,
                      );
                      const linkedLabel =
                        ep.linkedBlinkClassification === "complete"
                          ? "Parpadeo completo vinculado"
                          : ep.linkedBlinkClassification === "incomplete"
                            ? "Parpadeo incompleto vinculado"
                            : "Sin parpadeo vinculado en cámara";

                      return (
                        <View
                          key={ep.id}
                          style={[
                            styles.episodeCard,
                            { backgroundColor: brand.canvas, borderColor: brand.border },
                          ]}
                        >
                          <View style={styles.episodeTopRow}>
                            <ThemedText variant="subhead" style={{ color: brand.textPrimary, fontWeight: "700" }}>
                              Episodio #{ep.episodeIndex} · t = {formatRelativeClock(ep.blurReportedMs)}
                            </ThemedText>
                            <View
                              style={[
                                styles.smallPill,
                                {
                                  backgroundColor: ep.recoveredClarity
                                    ? brand.successSoft
                                    : brand.warningSoft,
                                },
                              ]}
                            >
                              <ThemedText
                                variant="caption"
                                style={{
                                  color: ep.recoveredClarity ? brand.success : brand.warning,
                                  fontWeight: "700",
                                }}
                              >
                                {ep.recoveredClarity ? "Recuperó nitidez" : "Siguió borroso"}
                              </ThemedText>
                            </View>
                          </View>

                          <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                            {linkedLabel} · Recuperación: {formatMsOrSec(ep.subjectiveRecoveryMs)}
                          </ThemedText>
                          <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                            Tiempo desde último parpadeo completo previo:{" "}
                            {sinceCompleteMs !== null
                              ? formatMsOrSec(sinceCompleteMs)
                              : "ninguno previo"}
                          </ThemedText>
                        </View>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Calibration snapshot for scientific traceability */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: brand.surface,
                  borderColor: brand.border,
                  boxShadow: shadows.card,
                },
              ]}
            >
              <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
                Calibración y umbrales aplicados
              </ThemedText>
              <DataRow
                label="Ojo abierto (Izq / Der)"
                value={`${session.calibration.baselineOpenLeft.toFixed(2)} / ${session.calibration.baselineOpenRight.toFixed(2)}`}
              />
              <DataRow
                label="Cierre completo (Izq / Der)"
                value={`${session.calibration.baselineClosedLeft.toFixed(2)} / ${session.calibration.baselineClosedRight.toFixed(2)}`}
              />
              <DataRow
                label="Histéresis (inicio / fin)"
                value={`${Math.round(session.calibration.thresholds.startThreshold * 100)}% / ${Math.round(session.calibration.thresholds.endThreshold * 100)}%`}
              />
              <DataRow
                label="Incompleto / Completo"
                value={`≥ ${Math.round(session.calibration.thresholds.incompleteMinPeak * 100)}% / ≥ ${Math.round(session.calibration.thresholds.completeMinPeak * 100)}%`}
              />
            </View>

            {/* Chronological synchronized event log */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: brand.surface,
                  borderColor: brand.border,
                  boxShadow: shadows.card,
                },
              ]}
            >
              <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
                Registro cronológico ({timeline.length} eventos)
              </ThemedText>

              {timeline.length === 0 ? (
                <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                  No se registraron eventos en esta sesión.
                </ThemedText>
              ) : (
                <View style={styles.eventsList}>
                  {visibleEvents.map((entry) => (
                    <View
                      key={entry.eventId}
                      style={[styles.eventRow, { borderBottomColor: brand.border }]}
                    >
                      <ThemedText
                        variant="caption"
                        style={[styles.eventTime, { color: brand.textSecondary }]}
                      >
                        {formatRelativeClock(entry.timestampMs)}
                      </ThemedText>
                      <View style={styles.eventMain}>
                        <ThemedText variant="caption" style={{ color: brand.textPrimary, fontWeight: "600" }}>
                          {getTimelineEventLabel(entry.kind)}
                          {entry.episodeIndex !== null ? ` (Ep. #${entry.episodeIndex})` : ""}
                        </ThemedText>
                        <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                          {entry.durationMs !== null ? `${entry.durationMs} ms` : ""}
                          {entry.peakClosureMean !== null
                            ? `${entry.durationMs !== null ? " · " : ""}cierre ${Math.round(entry.peakClosureMean * 100)}%`
                            : ""}
                        </ThemedText>
                      </View>
                    </View>
                  ))}

                  {timeline.length > 15 ? (
                    <Button
                      title={
                        showAllEvents
                          ? "Mostrar menos eventos"
                          : `Ver todos los eventos (${timeline.length})`
                      }
                      variant="ghost"
                      size="sm"
                      onPress={() => setShowAllEvents((prev) => !prev)}
                    />
                  ) : null}
                </View>
              )}
            </View>

            <View style={styles.dangerZone}>
              <Button
                title="Eliminar sesión"
                variant="danger"
                size="sm"
                onPress={handleDelete}
                testID="session-delete"
              />
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function SegmentTab({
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
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.segmentTab,
        {
          backgroundColor: selected ? brand.primary : "transparent",
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <ThemedText
        variant="subhead"
        style={{
          color: selected ? brand.onPrimary : brand.textSecondary,
          fontWeight: selected ? "700" : "500",
        }}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
}

function MetricTile({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent: string;
}) {
  const brand = useBrandColors();
  return (
    <View style={[styles.metricTile, { backgroundColor: brand.canvas, borderColor: brand.border }]}>
      <ThemedText variant="headline" style={{ color: accent, textAlign: "center" }}>
        {value}
      </ThemedText>
      <ThemedText variant="caption" style={{ color: brand.textSecondary, textAlign: "center" }}>
        {label}
      </ThemedText>
    </View>
  );
}

function DataRow({ label, value }: { label: string; value: string }) {
  const brand = useBrandColors();
  return (
    <View style={[styles.dataRow, { borderBottomColor: brand.border }]}>
      <ThemedText variant="caption" style={{ color: brand.textSecondary, flex: 1 }}>
        {label}
      </ThemedText>
      <ThemedText
        variant="caption"
        style={{ color: brand.textPrimary, fontWeight: "600", textAlign: "right" }}
      >
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  centerBox: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
    gap: spacing.md,
  },
  content: {
    padding: spacing.mdLg,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  card: {
    padding: spacing.mdLg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.smMd,
  },
  calloutCard: {
    padding: spacing.mdLg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.xs,
  },
  headerTopRow: {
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
  warningBox: {
    padding: spacing.smMd,
    borderRadius: radius.md,
    borderCurve: "continuous",
  },
  segmentedBar: {
    flexDirection: "row",
    padding: 4,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: 4,
  },
  segmentTab: {
    flex: 1,
    minHeight: 42,
    borderRadius: radius.md,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  metricTile: {
    flexBasis: "47%",
    flexGrow: 1,
    padding: spacing.md,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    gap: 4,
  },
  researchToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.smMd,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.sm,
  },
  researchToggleText: {
    flex: 1,
    gap: 2,
  },
  researchDrawer: {
    gap: spacing.md,
    paddingTop: spacing.xs,
  },
  researchOption: {
    gap: 4,
  },
  dataRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacing.md,
  },
  episodesList: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  episodeCard: {
    padding: spacing.smMd,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: 4,
  },
  episodeTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  smallPill: {
    paddingVertical: 2,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.full,
  },
  eventsList: {
    gap: spacing.xs,
  },
  eventRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacing.smMd,
  },
  eventTime: {
    width: 54,
    fontVariant: ["tabular-nums"],
  },
  eventMain: {
    flex: 1,
    gap: 2,
  },
  dangerZone: {
    paddingTop: spacing.sm,
    alignItems: "center",
  },
});
