import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  BlinkFrameNativeEvent,
  BlinkVisionView,
  hasCameraPermission,
  isBlinkVisionAvailable,
  requestCameraPermission,
} from "@modules/blink-vision";
import { Button } from "@/components/button";
import { ThemedText } from "@/components/themed-text";
import {
  BlinkDetector,
  BlinkEvent,
  BlinkMetricsSummary,
  createDefaultCalibration,
} from "@/core";
import { cameraHudColors, radius, shadows, spacing, useBrandColors } from "@/theme";

interface LiveTelemetry {
  faceDetected: boolean;
  eyeLeft: number;
  eyeRight: number;
  brightness: number;
  fps: number;
  guidance: {
    label: string;
    tone: "ok" | "warn";
  };
}

function computeGuidance(frame: BlinkFrameNativeEvent): LiveTelemetry["guidance"] {
  if (!frame.faceDetected) {
    return { label: "Buscando rostro... mirá hacia la cámara", tone: "warn" };
  }
  if (frame.brightness < 0.22) {
    return { label: "Buscá un lugar con un poco más de luz", tone: "warn" };
  }
  const widthRatio = frame.faceWidthRatio ?? 0.35;
  if (widthRatio < 0.2) {
    return { label: "Acercate un poquito al celular", tone: "warn" };
  }
  if (widthRatio > 0.65) {
    return { label: "Alejate un poquito del celular", tone: "warn" };
  }
  const cx = frame.faceCenterX ?? 0.5;
  const cy = frame.faceCenterY ?? 0.5;
  if (cx < 0.28 || cx > 0.72 || cy < 0.22 || cy > 0.78) {
    return { label: "Centrá tu cara dentro del marco", tone: "warn" };
  }
  return { label: "Encuadre e iluminación óptimos", tone: "ok" };
}

const INITIAL_TELEMETRY: LiveTelemetry = {
  faceDetected: false,
  eyeLeft: 0,
  eyeRight: 0,
  brightness: 0,
  fps: 0,
  guidance: { label: "Presioná Iniciar para probar la cámara", tone: "warn" },
};

export function VisionLabScreen() {
  const brand = useBrandColors();
  const nativeSupported = isBlinkVisionAvailable();

  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [visionReady, setVisionReady] = useState(false);
  const [frameCount, setFrameCount] = useState(0);
  const [visionError, setVisionError] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<LiveTelemetry>(INITIAL_TELEMETRY);
  const [summary, setSummary] = useState<BlinkMetricsSummary | null>(null);
  const [lastBlink, setLastBlink] = useState<BlinkEvent | null>(null);

  const detectorRef = useRef<BlinkDetector>(
    new BlinkDetector({ calibration: createDefaultCalibration() }),
  );
  const firstFrameTimestampRef = useRef<number | null>(null);
  const lastUiPaintRef = useRef<number>(0);

  useEffect(() => {
    hasCameraPermission().then(setPermissionGranted);
  }, []);

  const handleRequestPermission = useCallback(async () => {
    const granted = await requestCameraPermission();
    setPermissionGranted(granted);
    if (granted) {
      setVisionError(null);
      setIsRunning(true);
    }
  }, []);

  const handleReset = useCallback(() => {
    detectorRef.current = new BlinkDetector({ calibration: createDefaultCalibration() });
    firstFrameTimestampRef.current = null;
    setSummary(null);
    setLastBlink(null);
    Haptics.selectionAsync().catch(() => {});
  }, []);

  const handleToggleRunning = useCallback(() => {
    setVisionError(null);
    setIsRunning((prev) => !prev);
  }, []);

  const handleBlinkFrame = useCallback(
    ({ nativeEvent }: { nativeEvent: BlinkFrameNativeEvent }) => {
      if (firstFrameTimestampRef.current === null) {
        firstFrameTimestampRef.current = nativeEvent.timestampMs;
        console.log("[BlinkVision] First frame received:", JSON.stringify(nativeEvent));
      }
      const relativeMs = Math.max(0, nativeEvent.timestampMs - firstFrameTimestampRef.current);

      const detected = detectorRef.current.pushSample({
        timestampMs: relativeMs,
        rawLeft: nativeEvent.eyeBlinkLeft ?? null,
        rawRight: nativeEvent.eyeBlinkRight ?? null,
        faceDetected: nativeEvent.faceDetected,
      });

      if (detected) {
        setLastBlink(detected);
        setSummary(detectorRef.current.getSummary());
        Haptics.impactAsync(
          detected.classification === "complete"
            ? Haptics.ImpactFeedbackStyle.Light
            : Haptics.ImpactFeedbackStyle.Soft,
        ).catch(() => {});
      }

      // Throttle visual meter repaints to ~15Hz while BlinkDetector processes every native frame
      const now = Date.now();
      if (now - lastUiPaintRef.current >= 66) {
        lastUiPaintRef.current = now;
        setFrameCount((c) => c + 1);
        setTelemetry({
          faceDetected: nativeEvent.faceDetected,
          eyeLeft: nativeEvent.eyeBlinkLeft ?? 0,
          eyeRight: nativeEvent.eyeBlinkRight ?? 0,
          brightness: nativeEvent.brightness,
          fps: nativeEvent.fps,
          guidance: computeGuidance(nativeEvent),
        });
        setSummary(detectorRef.current.getSummary());
      }
    },
    [],
  );

  const handleVisionReady = useCallback(
    ({ nativeEvent }: { nativeEvent: { ready: boolean } }) => {
      console.log("[BlinkVision] Ready:", JSON.stringify(nativeEvent));
      setVisionReady(Boolean(nativeEvent.ready));
    },
    [],
  );

  const handleVisionError = useCallback(
    ({ nativeEvent }: { nativeEvent: { message: string } }) => {
      console.error("[BlinkVision] Native error:", nativeEvent.message);
      setVisionError(nativeEvent.message);
    },
    [],
  );

  const leftPct = Math.round(telemetry.eyeLeft * 100);
  const rightPct = Math.round(telemetry.eyeRight * 100);

  return (
    <SafeAreaView edges={["bottom"]} style={[styles.safeArea, { backgroundColor: brand.canvas }]}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      >
        <View
          style={[
            styles.cameraContainer,
            {
              borderColor:
                isRunning && telemetry.guidance.tone === "ok" ? brand.success : brand.border,
              boxShadow: shadows.card,
            },
          ]}
        >
          {permissionGranted ? (
            <BlinkVisionView
              active={isRunning}
              showPreview
              onBlinkFrame={handleBlinkFrame}
              onVisionReady={handleVisionReady}
              onVisionError={handleVisionError}
              style={styles.cameraView}
            />
          ) : (
            <View style={[styles.permissionBox, { backgroundColor: brand.surface }]}>
              <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
                Necesitamos acceso a la cámara frontal
              </ThemedText>
              <ThemedText
                variant="subhead"
                style={{ color: brand.textSecondary, textAlign: "center" }}
              >
                El análisis corre 100% en tu teléfono. Blink Kids nunca graba ni guarda videos ni
                fotos.
              </ThemedText>
              <Button
                title="Permitir cámara frontal"
                onPress={handleRequestPermission}
                testID="lab-request-camera"
              />
            </View>
          )}

          {isRunning ? (
            <View style={styles.overlayTop}>
              <View style={[styles.badge, { backgroundColor: cameraHudColors.badgeNeutral }]}>
                <ThemedText variant="caption" style={{ color: cameraHudColors.badgeText }}>
                  {telemetry.fps.toFixed(1)} FPS
                </ThemedText>
              </View>
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor:
                      telemetry.guidance.tone === "ok"
                        ? cameraHudColors.badgeOk
                        : cameraHudColors.badgeWarn,
                  },
                ]}
              >
                <ThemedText variant="caption" style={{ color: cameraHudColors.badgeText }}>
                  {telemetry.guidance.label}
                </ThemedText>
              </View>
            </View>
          ) : null}
        </View>

        {!nativeSupported ? (
          <View style={[styles.alertBox, { backgroundColor: brand.warningSoft }]}>
            <ThemedText variant="subhead" style={{ color: brand.warning }}>
              Módulo nativo MediaPipe inactivo: instalá el Development Build (.apk) generado con
              EAS Build en tu Android físico para ver la detección real.
            </ThemedText>
          </View>
        ) : null}

        <View style={[styles.alertBox, { backgroundColor: brand.secondarySoft }]}>
          <ThemedText variant="caption" style={{ color: brand.secondary }}>
            Diagnóstico: nativo={nativeSupported ? "OK" : "NO"} · permiso=
            {permissionGranted ? "OK" : "NO"} · cámaraReady={visionReady ? "OK" : "NO"} · ticks=
            {frameCount}
          </ThemedText>
        </View>

        {visionError ? (
          <View style={[styles.alertBox, { backgroundColor: brand.dangerSoft }]}>
            <ThemedText variant="subhead" style={{ color: brand.danger }}>
              {visionError}
            </ThemedText>
          </View>
        ) : null}

        <View style={styles.actionsRow}>
          <Button
            title={isRunning ? "Pausar análisis" : "Iniciar análisis"}
            variant={isRunning ? "secondary" : "primary"}
            disabled={!permissionGranted}
            onPress={handleToggleRunning}
            style={styles.actionBtn}
            testID="lab-toggle-running"
          />
          <Button
            title="Reiniciar"
            variant="ghost"
            onPress={handleReset}
            testID="lab-reset"
          />
        </View>

        <View
          style={[
            styles.panel,
            { backgroundColor: brand.surface, borderColor: brand.border, boxShadow: shadows.card },
          ]}
        >
          <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
            Señal ocular en tiempo real (MediaPipe)
          </ThemedText>

          <ClosureMeter label="Ojo izquierdo" percent={leftPct} color={brand.primary} />
          <ClosureMeter label="Ojo derecho" percent={rightPct} color={brand.secondary} />

          <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
            Completo: ≥ 80% de cierre · Incompleto: 25%–79% · Luz estimada:{" "}
            {Math.round(telemetry.brightness * 100)}%
          </ThemedText>
        </View>

        <View
          style={[
            styles.panel,
            { backgroundColor: brand.surface, borderColor: brand.border, boxShadow: shadows.card },
          ]}
        >
          <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
            Conteo en vivo
          </ThemedText>

          <View style={styles.metricsGrid}>
            <MetricTile
              label="Total"
              value={String(summary?.totalBlinks ?? 0)}
              accent={brand.textPrimary}
            />
            <MetricTile
              label="Completos"
              value={String(summary?.completeBlinks ?? 0)}
              accent={brand.success}
            />
            <MetricTile
              label="Incompletos"
              value={String(summary?.incompleteBlinks ?? 0)}
              accent={brand.warning}
            />
            <MetricTile
              label="Parp./min"
              value={summary ? summary.blinksPerMin.toFixed(1) : "0.0"}
              accent={brand.primary}
            />
          </View>

          {lastBlink ? (
            <View style={[styles.lastBlinkBox, { backgroundColor: brand.primarySoft }]}>
              <ThemedText variant="caption" style={{ color: brand.primary }}>
                Último parpadeo #{lastBlink.seqIndex}:{" "}
                {lastBlink.classification === "complete" ? "COMPLETO" : "INCOMPLETO"} ·{" "}
                {lastBlink.durationMs} ms · Pico {Math.round(lastBlink.peakClosureMean * 100)}%
              </ThemedText>
            </View>
          ) : (
            <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
              Parpadeá frente a la cámara para validar la detección en vivo.
            </ThemedText>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function ClosureMeter({
  label,
  percent,
  color,
}: {
  label: string;
  percent: number;
  color: string;
}) {
  const brand = useBrandColors();
  return (
    <View style={styles.meterRow}>
      <View style={styles.meterHeader}>
        <ThemedText variant="subhead" style={{ color: brand.textPrimary }}>
          {label}
        </ThemedText>
        <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
          {percent}%
        </ThemedText>
      </View>
      <View style={[styles.meterTrack, { backgroundColor: brand.border }]}>
        <View style={[styles.meterFill, { width: `${percent}%`, backgroundColor: color }]} />
      </View>
    </View>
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
      <ThemedText variant="title" style={{ color: accent }}>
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
    padding: spacing.md,
    gap: spacing.md,
  },
  cameraContainer: {
    height: 300,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 2,
    overflow: "hidden",
    position: "relative",
  },
  cameraView: {
    flex: 1,
  },
  permissionBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
    gap: spacing.smMd,
  },
  overlayTop: {
    position: "absolute",
    top: spacing.smMd,
    left: spacing.smMd,
    right: spacing.smMd,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    justifyContent: "space-between",
  },
  badge: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
  },
  alertBox: {
    padding: spacing.smMd,
    borderRadius: radius.md,
    borderCurve: "continuous",
  },
  actionsRow: {
    flexDirection: "row",
    gap: spacing.smMd,
  },
  actionBtn: {
    flex: 1,
  },
  panel: {
    padding: spacing.md,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.smMd,
  },
  meterRow: {
    gap: spacing.xs,
  },
  meterHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  meterTrack: {
    height: 10,
    borderRadius: radius.full,
    overflow: "hidden",
  },
  meterFill: {
    height: "100%",
    borderRadius: radius.full,
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  metricTile: {
    flexBasis: "47%",
    flexGrow: 1,
    padding: spacing.smMd,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    gap: 2,
  },
  lastBlinkBox: {
    padding: spacing.smMd,
    borderRadius: radius.md,
    borderCurve: "continuous",
  },
});
