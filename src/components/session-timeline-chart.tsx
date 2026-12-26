import { StyleSheet, View } from "react-native";
import { ThemedText } from "@/components/themed-text";
import type { BlinkEvent, StabilityEpisode } from "@/core";
import { radius, spacing, useBrandColors } from "@/theme";

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function clampPct(value: number): number {
  if (value <= 0) return 0;
  if (value >= 100) return 100;
  return value;
}

/**
 * Pure React Native visual timeline synchronizing camera BlinkEvents
 * and Visual Stability episodes along the exact session millisecond axis.
 */
export function SessionTimelineChart({
  durationMs,
  blinkEvents,
  stabilityEpisodes,
  showStabilityTrack,
}: {
  durationMs: number;
  blinkEvents: BlinkEvent[];
  stabilityEpisodes: StabilityEpisode[];
  showStabilityTrack: boolean;
}) {
  const brand = useBrandColors();
  const safeDuration = Math.max(1000, durationMs);
  const midMs = Math.round(safeDuration / 2);

  return (
    <View style={styles.container}>
      <View style={styles.trackBlock}>
        <View style={styles.trackHeader}>
          <ThemedText variant="caption" style={{ color: brand.textSecondary, fontWeight: "600" }}>
            Parpadeos detectados ({blinkEvents.length})
          </ThemedText>
          <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
            Altura = cierre palpebral
          </ThemedText>
        </View>

        <View
          style={[
            styles.blinkTrack,
            { backgroundColor: brand.canvas, borderColor: brand.border },
          ]}
        >
          {/* 80% complete-blink reference guideline */}
          <View
            style={[
              styles.thresholdLine,
              {
                bottom: "80%",
                borderColor: brand.border,
              },
            ]}
          />

          {blinkEvents.length === 0 ? (
            <View style={styles.emptyTrackOverlay}>
              <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                Sin parpadeos registrados en esta sesión
              </ThemedText>
            </View>
          ) : (
            blinkEvents.map((ev) => {
              const leftPct = clampPct((ev.startMs / safeDuration) * 100);
              const heightPct = Math.max(18, Math.min(96, Math.round(ev.peakClosureMean * 100)));
              const color =
                ev.classification === "complete" ? brand.success : brand.warning;

              return (
                <View
                  key={ev.id}
                  style={[
                    styles.blinkBar,
                    {
                      left: `${leftPct}%`,
                      height: `${heightPct}%`,
                      backgroundColor: color,
                    },
                  ]}
                />
              );
            })
          )}
        </View>
      </View>

      {showStabilityTrack ? (
        <View style={styles.trackBlock}>
          <View style={styles.trackHeader}>
            <ThemedText variant="caption" style={{ color: brand.textSecondary, fontWeight: "600" }}>
              Episodios de borrosidad ({stabilityEpisodes.length})
            </ThemedText>
            <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
              Inicio → respuesta
            </ThemedText>
          </View>

          <View
            style={[
              styles.stabilityTrack,
              { backgroundColor: brand.canvas, borderColor: brand.border },
            ]}
          >
            {stabilityEpisodes.length === 0 ? (
              <View style={styles.emptyTrackOverlay}>
                <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                  Sin episodios de borrosidad reportados
                </ThemedText>
              </View>
            ) : (
              stabilityEpisodes.map((ep) => {
                const startPct = clampPct((ep.blurReportedMs / safeDuration) * 100);
                const endPct = clampPct((ep.recoveryReportedMs / safeDuration) * 100);
                const spanPct = Math.max(1.5, endPct - startPct);
                const endColor = ep.recoveredClarity ? brand.success : brand.warning;

                return (
                  <View key={ep.id} style={styles.episodeOverlay} pointerEvents="none">
                    <View
                      style={[
                        styles.episodeSpan,
                        {
                          left: `${startPct}%`,
                          width: `${Math.min(100 - startPct, spanPct)}%`,
                          backgroundColor: ep.recoveredClarity
                            ? brand.successSoft
                            : brand.warningSoft,
                          borderColor: endColor,
                        },
                      ]}
                    />
                    <View
                      style={[
                        styles.blurDot,
                        {
                          left: `${startPct}%`,
                          backgroundColor: brand.danger,
                        },
                      ]}
                    />
                    <View
                      style={[
                        styles.recoveryDot,
                        {
                          left: `${endPct}%`,
                          backgroundColor: endColor,
                        },
                      ]}
                    />
                  </View>
                );
              })
            )}
          </View>
        </View>
      ) : null}

      <View style={styles.axisRow}>
        <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
          0:00
        </ThemedText>
        <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
          {formatClock(midMs)}
        </ThemedText>
        <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
          {formatClock(safeDuration)}
        </ThemedText>
      </View>

      <View style={styles.legendRow}>
        <LegendItem color={brand.success} label="Parpadeo completo" />
        <LegendItem color={brand.warning} label="Parpadeo incompleto" />
        {showStabilityTrack ? <LegendItem color={brand.danger} label="Borrosidad" /> : null}
      </View>
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  const brand = useBrandColors();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.smMd,
  },
  trackBlock: {
    gap: spacing.xs,
  },
  trackHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  blinkTrack: {
    height: 76,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    position: "relative",
    overflow: "hidden",
  },
  thresholdLine: {
    position: "absolute",
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderStyle: "dashed",
  },
  blinkBar: {
    position: "absolute",
    bottom: 0,
    width: 4,
    marginLeft: -2,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  stabilityTrack: {
    height: 44,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    position: "relative",
    overflow: "hidden",
  },
  episodeOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: "center",
  },
  episodeSpan: {
    position: "absolute",
    height: 16,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  blurDot: {
    position: "absolute",
    width: 10,
    height: 10,
    marginLeft: -5,
    borderRadius: radius.full,
  },
  recoveryDot: {
    position: "absolute",
    width: 8,
    height: 8,
    marginLeft: -4,
    borderRadius: radius.full,
  },
  emptyTrackOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  axisRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  legendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: radius.full,
  },
});
