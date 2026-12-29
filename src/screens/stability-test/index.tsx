import * as Device from "expo-device";
import * as Haptics from "expo-haptics";
import { Link, router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, BackHandler, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  BlinkFrameNativeEvent,
  BlinkVisionView,
  hasCameraPermission,
  isBlinkVisionAvailable,
  requestCameraPermission,
} from "@modules/blink-vision";
import { AppIcon } from "@/components/app-icon";
import { Button } from "@/components/button";
import { CalibrationGuidanceCard } from "@/components/calibration-guidance-card";
import { CompletionBadge } from "@/components/completion-badge";
import {
  STABILITY_STIMULUS_OPTIONS,
  StabilityStimulus,
  type StabilityStimulusId,
} from "@/components/stability-stimulus";
import { ThemedText } from "@/components/themed-text";
import {
  BlinkCalibrator,
  BlinkDetector,
  type CalibrationProfile,
  type CalibrationSnapshot,
  createDefaultCalibration,
  type DevicePlatform,
  SessionClock,
  type SessionRecord,
  type StabilityState,
  VisualStabilityEngine,
} from "@/core";
import { generateUuid, saveSession, useDatabase } from "@/db";
import { cameraHudColors, radius, shadows, spacing, useBrandColors } from "@/theme";

type TestStage = "SETUP" | "CALIBRATING" | "RUNNING" | "SAVING" | "COMPLETED";

const DURATION_CHOICES_SEC = [30, 60, 120, 180, 300] as const;
const FACE_LOST_BANNER_MS = 2000;
const BLINK_PROMPT_FALLBACK_MS = 4500;
const FINAL_EPISODE_GRACE_MS = 10_000;

function formatDurationChip(sec: number): string {
  if (sec < 60) return `${sec} s`;
  return `${sec / 60} min`;
}

function formatCountdown(remainingMs: number): string {
  const secs = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

function formatMsAsFriendlyDuration(ms: number | null): string {
  if (ms === null) return "—";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(1)} s`;
}

function getPlatformId(): DevicePlatform {
  if (Platform.OS === "ios") return "ios";
  if (Platform.OS === "android") return "android";
  return "web";
}

export function StabilityTestScreen() {
  const brand = useBrandColors();
  const nativeSupported = isBlinkVisionAvailable();
  const { db, activeProfile, researchSettings, refreshData } = useDatabase();

  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);
  const [stage, setStage] = useState<TestStage>("SETUP");
  const [stimulusId, setStimulusId] = useState<StabilityStimulusId>("sharp_letters");
  const [durationSec, setDurationSec] = useState<number>(
    researchSettings.defaultStabilityDurationSec,
  );
  const [visionError, setVisionError] = useState<string | null>(null);

  const [calibrationSnap, setCalibrationSnap] = useState<CalibrationSnapshot | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [faceLostWarning, setFaceLostWarning] = useState(false);
  const [liveBlinkCount, setLiveBlinkCount] = useState(0);
  const [stabilityState, setStabilityState] = useState<StabilityState>("OBSERVING");
  const [episodesCount, setEpisodesCount] = useState(0);
  const [lastLinkedBlinkDetected, setLastLinkedBlinkDetected] = useState(false);
  const [finishingEpisodeGrace, setFinishingEpisodeGrace] = useState(false);
  const [savedSession, setSavedSession] = useState<SessionRecord | null>(null);

  // Refs for real-time native frame pipeline & single monotonic clock
  const stageRef = useRef<TestStage>("SETUP");
  const calibratorRef = useRef<BlinkCalibrator | null>(null);
  const lastGuidedBlinkCountRef = useRef(0);
  const detectorRef = useRef<BlinkDetector | null>(null);
  const stabilityEngineRef = useRef<VisualStabilityEngine | null>(null);
  const clockRef = useRef<SessionClock | null>(null);
  const calibrationProfileRef = useRef<CalibrationProfile | null>(null);

  const sessionStartWallIsoRef = useRef<string>("");
  const nativeClockOffsetMsRef = useRef<number | null>(null);
  const lastFaceSeenPerfMsRef = useRef<number>(0);
  const fpsSumRef = useRef(0);
  const fpsSamplesRef = useRef(0);
  const lastCalibrationPaintRef = useRef(0);
  const isFinalizingRef = useRef(false);
  const awaitingFinalEpisodeRef = useRef(false);
  const calibrationAutoStartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blinkPromptFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPendingTimers = useCallback(() => {
    if (calibrationAutoStartTimerRef.current) {
      clearTimeout(calibrationAutoStartTimerRef.current);
      calibrationAutoStartTimerRef.current = null;
    }
    if (blinkPromptFallbackTimerRef.current) {
      clearTimeout(blinkPromptFallbackTimerRef.current);
      blinkPromptFallbackTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  useEffect(() => {
    setDurationSec(researchSettings.defaultStabilityDurationSec);
  }, [researchSettings.defaultStabilityDurationSec]);

  useEffect(() => {
    hasCameraPermission().then(setPermissionGranted);
    return () => {
      clearPendingTimers();
    };
  }, [clearPendingTimers]);

  const plannedDurationMs = durationSec * 1000;

  const beginRunningSession = useCallback(
    (calibration: CalibrationProfile) => {
      clearPendingTimers();
      calibrationProfileRef.current = calibration;
      clockRef.current = new SessionClock();
      detectorRef.current = new BlinkDetector({
        calibration,
        idGenerator: () => generateUuid(),
      });
      stabilityEngineRef.current = new VisualStabilityEngine({
        idGenerator: () => generateUuid(),
      });

      lastFaceSeenPerfMsRef.current = performance.now();
      sessionStartWallIsoRef.current = new Date().toISOString();
      nativeClockOffsetMsRef.current = null;
      fpsSumRef.current = 0;
      fpsSamplesRef.current = 0;
      isFinalizingRef.current = false;
      awaitingFinalEpisodeRef.current = false;

      setElapsedMs(0);
      setLiveBlinkCount(0);
      setEpisodesCount(0);
      setStabilityState("OBSERVING");
      setLastLinkedBlinkDetected(false);
      setFinishingEpisodeGrace(false);
      setFaceLostWarning(false);
      setVisionError(null);

      stageRef.current = "RUNNING";
      setStage("RUNNING");
    },
    [clearPendingTimers],
  );

  const finalizeSession = useCallback(async () => {
    if (isFinalizingRef.current) return;
    isFinalizingRef.current = true;
    clearPendingTimers();
    stageRef.current = "SAVING";
    setStage("SAVING");

    try {
      const detector = detectorRef.current;
      const engine = stabilityEngineRef.current;
      const clock = clockRef.current;
      const calibration =
        calibrationProfileRef.current ??
        ({
          ...createDefaultCalibration(),
          thresholds: { ...researchSettings.blinkThresholds },
        } satisfies CalibrationProfile);

      const actualDurationMs = Math.max(1000, clock ? clock.elapsedMs() : plannedDurationMs);
      const endedAtIso = new Date().toISOString();
      const blinkSummary = detector
        ? detector.getSummary(actualDurationMs)
        : new BlinkDetector({ calibration }).getSummary(actualDurationMs);
      const blinkEvents = detector ? detector.getEvents() : [];
      const stabilitySummary = engine
        ? engine.getSummary()
        : new VisualStabilityEngine().getSummary();
      const stabilityEpisodes = engine ? engine.getEpisodes() : [];
      const avgFps =
        fpsSamplesRef.current > 0
          ? Number((fpsSumRef.current / fpsSamplesRef.current).toFixed(1))
          : 0;

      if (!db || !activeProfile) {
        throw new Error("No se encontró un perfil activo o base de datos lista para guardar.");
      }

      const record: SessionRecord = {
        id: generateUuid(),
        profileId: activeProfile.id,
        profileCode: activeProfile.code,
        profileAgeYears: activeProfile.ageYears,
        profileWearsGlasses: activeProfile.wearsGlasses,
        profileVisionCorrection: activeProfile.visionCorrection,
        profileDailyScreenHours: activeProfile.dailyScreenHours,
        profilePrimaryDevice: activeProfile.primaryDevice,
        profileEyeSymptoms: activeProfile.eyeSymptoms,
        profileEyeDropsUsage: activeProfile.eyeDropsUsage,
        sessionType: "visual_stability",
        stimulusId,
        plannedDurationMs,
        actualDurationMs,
        startedAtIso: sessionStartWallIsoRef.current || endedAtIso,
        endedAtIso,
        devicePlatform: getPlatformId(),
        deviceModel: Device.modelName ?? undefined,
        avgFps,
        calibration,
        blinkSummary,
        stabilitySummary,
        blinkEvents,
        stabilityEpisodes,
      };

      const persisted = await saveSession(db, record);
      await refreshData();
      setSavedSession(persisted);
      stageRef.current = "COMPLETED";
      setStage("COMPLETED");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "No se pudo guardar la sesión en la base local.";
      setVisionError(message);
      isFinalizingRef.current = false;
      stageRef.current = "SETUP";
      setStage("SETUP");
    }
  }, [
    activeProfile,
    clearPendingTimers,
    db,
    plannedDurationMs,
    refreshData,
    researchSettings.blinkThresholds,
    stimulusId,
  ]);

  // Session progress timer + >2s face-lost monitor during RUNNING
  useEffect(() => {
    if (stage !== "RUNNING") return;

    const timer = setInterval(() => {
      const clock = clockRef.current;
      const engine = stabilityEngineRef.current;
      if (!clock) return;

      const elapsed = clock.elapsedMs();
      setElapsedMs(elapsed);

      const sinceFaceMs = performance.now() - lastFaceSeenPerfMsRef.current;
      setFaceLostWarning(sinceFaceMs >= FACE_LOST_BANNER_MS);

      if (elapsed >= plannedDurationMs) {
        const currentEngineState = engine?.getState() ?? "OBSERVING";
        const graceExpired = elapsed >= plannedDurationMs + FINAL_EPISODE_GRACE_MS;

        if (currentEngineState === "OBSERVING" || graceExpired) {
          clearInterval(timer);
          finalizeSession().catch(() => {});
        } else if (!awaitingFinalEpisodeRef.current) {
          awaitingFinalEpisodeRef.current = true;
          setFinishingEpisodeGrace(true);
        }
      }
    }, 250);

    return () => clearInterval(timer);
  }, [finalizeSession, plannedDurationMs, stage]);

  const handleRequestPermission = useCallback(async () => {
    const granted = await requestCameraPermission();
    setPermissionGranted(granted);
    if (granted) {
      setVisionError(null);
    }
  }, []);

  const handleStartCalibration = useCallback(() => {
    clearPendingTimers();
    const calibrator = new BlinkCalibrator({
      thresholds: researchSettings.blinkThresholds,
    });
    calibratorRef.current = calibrator;
    lastGuidedBlinkCountRef.current = 0;
    lastCalibrationPaintRef.current = 0;
    setCalibrationSnap(calibrator.getSnapshot());
    setVisionError(null);
    stageRef.current = "CALIBRATING";
    setStage("CALIBRATING");
    Haptics.selectionAsync().catch(() => {});
  }, [clearPendingTimers, researchSettings.blinkThresholds]);

  const handleUseDefaultCalibration = useCallback(() => {
    clearPendingTimers();
    const fallback: CalibrationProfile = {
      ...createDefaultCalibration(),
      thresholds: { ...researchSettings.blinkThresholds },
    };
    Haptics.selectionAsync().catch(() => {});
    beginRunningSession(fallback);
  }, [beginRunningSession, clearPendingTimers, researchSettings.blinkThresholds]);

  const handleCancelRunning = useCallback(() => {
    Alert.alert(
      "Finalizar prueba",
      "¿Querés descartar esta sesión sin guardarla o finalizar y guardar lo registrado hasta ahora?",
      [
        { text: "Seguir prueba", style: "cancel" },
        {
          text: "Guardar hasta ahora",
          onPress: () => {
            finalizeSession().catch(() => {});
          },
        },
        {
          text: "Descartar",
          style: "destructive",
          onPress: () => {
            clearPendingTimers();
            stageRef.current = "SETUP";
            setStage("SETUP");
          },
        },
      ],
    );
  }, [clearPendingTimers, finalizeSession]);

  // Prevent accidental Android hardware back button exits during calibration or active test
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (stageRef.current === "RUNNING") {
        handleCancelRunning();
        return true;
      }
      if (stageRef.current === "CALIBRATING") {
        clearPendingTimers();
        calibratorRef.current = null;
        stageRef.current = "SETUP";
        setStage("SETUP");
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [clearPendingTimers, handleCancelRunning]);

  const handleReportBlur = useCallback(() => {
    const engine = stabilityEngineRef.current;
    const clock = clockRef.current;
    if (!engine || !clock || engine.getState() !== "OBSERVING") return;

    const nowRelMs = clock.elapsedMs();
    engine.reportBlur(nowRelMs);
    setLastLinkedBlinkDetected(false);
    setStabilityState("PROMPT_BLINK");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

    if (blinkPromptFallbackTimerRef.current) {
      clearTimeout(blinkPromptFallbackTimerRef.current);
    }
    blinkPromptFallbackTimerRef.current = setTimeout(() => {
      blinkPromptFallbackTimerRef.current = null;
      const activeEngine = stabilityEngineRef.current;
      if (stageRef.current === "RUNNING" && activeEngine?.getState() === "PROMPT_BLINK") {
        activeEngine.advanceToRecoveryQuestion();
        setStabilityState("AWAITING_RECOVERY");
      }
    }, BLINK_PROMPT_FALLBACK_MS);
  }, []);

  const handleManualBlinkAdvance = useCallback(() => {
    const engine = stabilityEngineRef.current;
    if (!engine || engine.getState() !== "PROMPT_BLINK") return;

    if (blinkPromptFallbackTimerRef.current) {
      clearTimeout(blinkPromptFallbackTimerRef.current);
      blinkPromptFallbackTimerRef.current = null;
    }
    engine.advanceToRecoveryQuestion();
    setStabilityState("AWAITING_RECOVERY");
    Haptics.selectionAsync().catch(() => {});
  }, []);

  const handleReportRecovery = useCallback(
    (recoveredClarity: boolean) => {
      const engine = stabilityEngineRef.current;
      const clock = clockRef.current;
      if (!engine || !clock) return;

      if (blinkPromptFallbackTimerRef.current) {
        clearTimeout(blinkPromptFallbackTimerRef.current);
        blinkPromptFallbackTimerRef.current = null;
      }

      const episode = engine.reportRecovery(clock.elapsedMs(), recoveredClarity);
      if (!episode) return;

      setEpisodesCount((c) => c + 1);
      setLastLinkedBlinkDetected(false);
      setStabilityState("OBSERVING");
      Haptics.selectionAsync().catch(() => {});

      if (awaitingFinalEpisodeRef.current) {
        finalizeSession().catch(() => {});
      }
    },
    [finalizeSession],
  );

  const handleBlinkFrame = useCallback(
    ({ nativeEvent }: { nativeEvent: BlinkFrameNativeEvent }) => {
      const currentStage = stageRef.current;

      if (currentStage === "CALIBRATING") {
        const calibrator = calibratorRef.current;
        if (!calibrator) return;

        const snap = calibrator.pushSample({
          timestampMs: nativeEvent.timestampMs,
          faceDetected: nativeEvent.faceDetected,
          brightness: nativeEvent.brightness,
          faceWidthRatio: nativeEvent.faceWidthRatio,
          faceCenterX: nativeEvent.faceCenterX,
          faceCenterY: nativeEvent.faceCenterY,
          rawLeft: nativeEvent.eyeBlinkLeft ?? null,
          rawRight: nativeEvent.eyeBlinkRight ?? null,
        });

        if (snap.guidedBlinksCompleted > lastGuidedBlinkCountRef.current) {
          lastGuidedBlinkCountRef.current = snap.guidedBlinksCompleted;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          setCalibrationSnap(snap);
        }

        if (snap.phase === "COMPLETE" && snap.result) {
          setCalibrationSnap(snap);
          calibratorRef.current = null;
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          const finalCalibration = snap.result;
          calibrationAutoStartTimerRef.current = setTimeout(() => {
            beginRunningSession(finalCalibration);
          }, 600);
          return;
        }

        const now = Date.now();
        if (now - lastCalibrationPaintRef.current >= 80) {
          lastCalibrationPaintRef.current = now;
          setCalibrationSnap(snap);
        }
        return;
      }

      if (currentStage === "RUNNING") {
        const detector = detectorRef.current;
        const clock = clockRef.current;
        if (!detector || !clock) return;

        const elapsedNow = clock.elapsedMs();
        if (nativeClockOffsetMsRef.current === null) {
          nativeClockOffsetMsRef.current = nativeEvent.timestampMs - elapsedNow;
        }
        const relativeMs = Math.max(
          0,
          Math.round(nativeEvent.timestampMs - nativeClockOffsetMsRef.current),
        );

        if (nativeEvent.faceDetected) {
          lastFaceSeenPerfMsRef.current = performance.now();
        }
        if (nativeEvent.fps > 0) {
          fpsSumRef.current += nativeEvent.fps;
          fpsSamplesRef.current += 1;
        }

        const blink = detector.pushSample({
          timestampMs: relativeMs,
          rawLeft: nativeEvent.eyeBlinkLeft ?? null,
          rawRight: nativeEvent.eyeBlinkRight ?? null,
          faceDetected: nativeEvent.faceDetected,
        });

        if (blink) {
          setLiveBlinkCount((c) => c + 1);

          const engine = stabilityEngineRef.current;
          if (engine && engine.onCameraBlinkDetected(blink)) {
            if (blinkPromptFallbackTimerRef.current) {
              clearTimeout(blinkPromptFallbackTimerRef.current);
              blinkPromptFallbackTimerRef.current = null;
            }
            setLastLinkedBlinkDetected(true);
            setStabilityState("AWAITING_RECOVERY");
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          }
        }
      }
    },
    [beginRunningSession],
  );

  const handleVisionError = useCallback(
    ({ nativeEvent }: { nativeEvent: { message: string } }) => {
      setVisionError(nativeEvent.message);
    },
    [],
  );

  const cameraMounted = permissionGranted && (stage === "CALIBRATING" || stage === "RUNNING");
  const showPreview = stage === "CALIBRATING";

  if (!activeProfile) {
    return (
      <SafeAreaView edges={["bottom"]} style={[styles.safeArea, { backgroundColor: brand.canvas }]}>
        <View style={styles.centerContainer}>
          <View
            style={[
              styles.card,
              { backgroundColor: brand.surface, borderColor: brand.border, boxShadow: shadows.card },
            ]}
          >
            <ThemedText variant="title" style={{ color: brand.textPrimary }}>
              Primero creá un perfil
            </ThemedText>
            <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
              Necesitamos un perfil local (nombre corto o código anónimo) para registrar el Visual
              Stability Test.
            </ThemedText>
            <Link href="/profile-form" asChild>
              <Button title="Crear perfil" variant="primary" size="lg" />
            </Link>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const linkedEpisodesCount = savedSession
    ? savedSession.stabilityEpisodes.filter((ep) => ep.linkedBlinkEventId !== null).length
    : 0;

  return (
    <SafeAreaView edges={["bottom"]} style={[styles.safeArea, { backgroundColor: brand.canvas }]}>
      {/* Single BlinkVisionView instance transitions seamlessly from preview (calibrating) to headless (running) */}
      {cameraMounted ? (
        <View
          style={
            showPreview
              ? [
                  styles.cameraVisibleWrapper,
                  {
                    borderColor:
                      calibrationSnap?.framing.tone === "ok" ? brand.success : brand.border,
                    boxShadow: shadows.card,
                  },
                ]
              : styles.cameraHeadlessWrapper
          }
          pointerEvents={showPreview ? "auto" : "none"}
        >
          <BlinkVisionView
            active
            showPreview={showPreview}
            onBlinkFrame={handleBlinkFrame}
            onVisionError={handleVisionError}
            style={styles.cameraFill}
          />
          {showPreview ? (
            <View style={styles.cameraOverlay} pointerEvents="none">
              <View
                style={[
                  styles.framingBadge,
                  {
                    backgroundColor:
                      calibrationSnap?.framing.tone === "ok"
                        ? cameraHudColors.badgeOk
                        : cameraHudColors.badgeWarn,
                  },
                ]}
              >
                <ThemedText
                  variant="caption"
                  style={{ color: cameraHudColors.badgeText, fontWeight: "600" }}
                >
                  {calibrationSnap?.framing.label ?? "Preparando cámara frontal..."}
                </ThemedText>
              </View>
              <View
                style={[
                  styles.faceGuideOval,
                  {
                    borderColor:
                      calibrationSnap?.framing.tone === "ok"
                        ? cameraHudColors.guideOk
                        : cameraHudColors.guideIdle,
                  },
                ]}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      {stage === "SETUP" ? (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.setupIntro}>
            <View
              style={[
                styles.profilePillBar,
                { backgroundColor: brand.surfaceMuted, borderColor: brand.border },
              ]}
            >
              <View style={[styles.profileDot, { backgroundColor: brand.secondary }]} />
              <ThemedText variant="caption" style={{ color: brand.textPrimary, fontWeight: "700" }}>
                {activeProfile.code}
              </ThemedText>
              <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                · {activeProfile.ageYears} años
                {activeProfile.wearsGlasses ? " · anteojos" : ""}
              </ThemedText>
            </View>

            <View
              style={[
                styles.howItWorksStrip,
                { backgroundColor: brand.surface, borderColor: brand.border },
              ]}
            >
              <StepLine number="1" text="Mirá el estímulo nítido con calma." />
              <StepLine number="2" text='Si se ve borroso, tocá "Se ve borroso".' />
              <StepLine number="3" text="Parpadeá cuando te avisemos y contanos si aclaró." />
            </View>
          </View>

          {!nativeSupported ? (
            <View style={[styles.noticeBox, { backgroundColor: brand.warningSoft }]}>
              <ThemedText variant="subhead" style={{ color: brand.warning }}>
                El módulo nativo MediaPipe requiere el Development Build (.apk) instalado en tu
                dispositivo.
              </ThemedText>
            </View>
          ) : null}

          {visionError ? (
            <View style={[styles.noticeBox, { backgroundColor: brand.dangerSoft }]}>
              <ThemedText variant="subhead" style={{ color: brand.danger }}>
                {visionError}
              </ThemedText>
            </View>
          ) : null}

          {permissionGranted === false ? (
            <View
              style={[
                styles.card,
                { backgroundColor: brand.surface, borderColor: brand.secondary, boxShadow: shadows.card },
              ]}
            >
              <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
                Permití la cámara frontal
              </ThemedText>
              <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
                Blink Kids sincroniza tus respuestas con el parpadeo real en memoria y nunca graba
                videos ni fotos.
              </ThemedText>
              <Button
                title="Permitir cámara frontal"
                variant="secondarySolid"
                onPress={handleRequestPermission}
              />
            </View>
          ) : null}

          <View style={styles.setupSection}>
            <ThemedText variant="eyebrow" style={{ color: brand.textSecondary }}>
              1 · Estímulo nítido
            </ThemedText>
            <View style={styles.optionStack}>
              {STABILITY_STIMULUS_OPTIONS.map((opt) => {
                const selected = stimulusId === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setStimulusId(opt.id);
                    }}
                    style={({ pressed }) => [
                      styles.stimulusOption,
                      {
                        backgroundColor: selected ? brand.secondarySoft : brand.surface,
                        borderColor: selected ? brand.secondary : brand.border,
                        borderWidth: selected ? 1.5 : 1,
                        opacity: pressed ? 0.82 : 1,
                      },
                    ]}
                  >
                    <View style={styles.stimulusOptionText}>
                      <ThemedText
                        variant="headline"
                        style={{ color: selected ? brand.secondary : brand.textPrimary }}
                      >
                        {opt.title}
                      </ThemedText>
                      <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                        {opt.subtitle}
                      </ThemedText>
                    </View>
                    <View
                      style={[
                        styles.checkCircle,
                        {
                          backgroundColor: selected ? brand.secondary : "transparent",
                          borderColor: selected ? brand.secondary : brand.border,
                        },
                      ]}
                    >
                      {selected ? (
                        <AppIcon name="check" size={12} color={brand.onSecondary} />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.setupSection}>
            <ThemedText variant="eyebrow" style={{ color: brand.textSecondary }}>
              2 · Duración de la prueba
            </ThemedText>
            <View style={[styles.durationTrack, { backgroundColor: brand.surfaceMuted }]}>
              {DURATION_CHOICES_SEC.map((sec) => {
                const selected = durationSec === sec;
                return (
                  <Pressable
                    key={sec}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setDurationSec(sec);
                    }}
                    style={({ pressed }) => [
                      styles.durationChip,
                      {
                        backgroundColor: selected ? brand.surface : "transparent",
                        boxShadow: selected ? shadows.card : undefined,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <ThemedText
                      variant="caption"
                      style={[
                        styles.tabularText,
                        {
                          color: selected ? brand.secondary : brand.textSecondary,
                          fontWeight: selected ? "700" : "600",
                        },
                      ]}
                    >
                      {formatDurationChip(sec)}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
            <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
              Estándar clínico recomendado: 2 min · 30 s sirve para una prueba rápida.
            </ThemedText>
          </View>

          <Button
            title="Comenzar calibración guiada"
            variant="secondarySolid"
            size="lg"
            disabled={!permissionGranted}
            onPress={handleStartCalibration}
            testID="stability-test-start-calibration"
          />
        </ScrollView>
      ) : null}

      {stage === "CALIBRATING" ? (
        <ScrollView contentContainerStyle={styles.calibrationContent}>
          <CalibrationGuidanceCard snapshot={calibrationSnap} />

          <View style={styles.calibrationActions}>
            <Button
              title="Usar calibración estándar"
              variant="ghost"
              size="sm"
              onPress={handleUseDefaultCalibration}
            />
            <Button
              title="Volver"
              variant="ghost"
              size="sm"
              onPress={() => {
                clearPendingTimers();
                calibratorRef.current = null;
                stageRef.current = "SETUP";
                setStage("SETUP");
              }}
            />
          </View>
        </ScrollView>
      ) : null}

      {stage === "RUNNING" ? (
        <View style={styles.runningContainer}>
          <View style={styles.runningHeader}>
            <View style={styles.runningTopRow}>
              <View style={[styles.liveDotBadge, { backgroundColor: brand.secondarySoft }]}>
                <View style={[styles.liveDot, { backgroundColor: brand.secondary }]} />
                <ThemedText
                  variant="caption"
                  style={[styles.tabularText, { color: brand.secondary, fontWeight: "700" }]}
                >
                  {liveBlinkCount} parp. · {episodesCount} ep.
                </ThemedText>
              </View>
              <ThemedText
                variant="headline"
                style={[styles.tabularText, { color: brand.textPrimary }]}
              >
                {formatCountdown(plannedDurationMs - elapsedMs)}
              </ThemedText>
            </View>

            <View style={[styles.progressTrack, { backgroundColor: brand.border }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.min(100, (elapsedMs / Math.max(1, plannedDurationMs)) * 100)}%`,
                    backgroundColor: brand.secondary,
                  },
                ]}
              />
            </View>

            {faceLostWarning ? (
              <View style={[styles.statusBanner, { backgroundColor: brand.warningSoft }]}>
                <ThemedText variant="caption" style={{ color: brand.warning, fontWeight: "600" }}>
                  No vemos tu rostro — acomodá un poquito el celular hacia vos
                </ThemedText>
              </View>
            ) : null}

            {finishingEpisodeGrace ? (
              <View style={[styles.statusBanner, { backgroundColor: brand.primarySoft }]}>
                <ThemedText variant="caption" style={{ color: brand.primary, fontWeight: "600" }}>
                  Tiempo cumplido — respondé este último episodio para finalizar
                </ThemedText>
              </View>
            ) : null}
          </View>

          <View style={styles.stimulusZone}>
            <StabilityStimulus
              stimulusId={stimulusId}
              ageYears={activeProfile.ageYears}
              highlighted={stabilityState !== "OBSERVING"}
            />
          </View>

          {/* Ergonomic thumb-zone interaction panel — never covers the stimulus */}
          <View style={styles.interactionZone}>
            {stabilityState === "OBSERVING" ? (
              <View style={styles.observingControls}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Se ve borroso"
                  onPress={handleReportBlur}
                  testID="stability-report-blur"
                  style={({ pressed }) => [
                    styles.blurPrimaryButton,
                    {
                      backgroundColor: brand.secondary,
                      boxShadow: shadows.raised,
                      opacity: pressed ? 0.86 : 1,
                    },
                  ]}
                >
                  <View style={styles.blurButtonTitleRow}>
                    <AppIcon name="target" size={20} color={brand.onSecondary} />
                    <ThemedText variant="title" style={{ color: brand.onSecondary }}>
                      Se ve borroso
                    </ThemedText>
                  </View>
                  <ThemedText
                    variant="caption"
                    style={{ color: brand.onSecondary, opacity: 0.9 }}
                  >
                    Tocá acá apenas notes que pierde nitidez
                  </ThemedText>
                </Pressable>
              </View>
            ) : null}

            {stabilityState === "PROMPT_BLINK" ? (
              <View
                style={[
                  styles.episodePanel,
                  {
                    backgroundColor: brand.secondarySoft,
                    borderColor: brand.secondary,
                  },
                ]}
              >
                <View style={styles.episodePanelHeader}>
                  <ThemedText variant="title" style={{ color: brand.secondary }}>
                    Ahora parpadeá
                  </ThemedText>
                  <ThemedText variant="subhead" style={{ color: brand.textPrimary }}>
                    Hacé un parpadeo completo suave mirando la imagen...
                  </ThemedText>
                </View>
                <Button
                  title="Ya parpadeé"
                  variant="ghost"
                  size="sm"
                  onPress={handleManualBlinkAdvance}
                  testID="stability-manual-blink-advance"
                />
              </View>
            ) : null}

            {stabilityState === "AWAITING_RECOVERY" ? (
              <View
                style={[
                  styles.episodePanel,
                  {
                    backgroundColor: brand.surface,
                    borderColor: brand.primary,
                    boxShadow: shadows.raised,
                  },
                ]}
              >
                <View style={styles.recoveryTopRow}>
                  <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
                    ¿Volvió a verse nítido?
                  </ThemedText>
                  {lastLinkedBlinkDetected ? (
                    <View style={[styles.linkedPill, { backgroundColor: brand.successSoft }]}>
                      <ThemedText
                        variant="caption"
                        style={{ color: brand.success, fontWeight: "700" }}
                      >
                        Parpadeo detectado
                      </ThemedText>
                    </View>
                  ) : null}
                </View>

                <View style={styles.recoveryButtonsRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Sí, veo nítido"
                    onPress={() => handleReportRecovery(true)}
                    testID="stability-answer-clear"
                    style={({ pressed }) => [
                      styles.recoveryButton,
                      {
                        backgroundColor: brand.success,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <ThemedText
                      variant="headline"
                      style={{ color: brand.onPrimary, textAlign: "center" }}
                    >
                      Sí, veo nítido
                    </ThemedText>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Sigue borroso"
                    onPress={() => handleReportRecovery(false)}
                    testID="stability-answer-blurry"
                    style={({ pressed }) => [
                      styles.recoveryButton,
                      {
                        backgroundColor: brand.warningSoft,
                        borderColor: brand.warning,
                        borderWidth: 1.5,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <ThemedText
                      variant="headline"
                      style={{ color: brand.warning, textAlign: "center" }}
                    >
                      Sigue borroso
                    </ThemedText>
                  </Pressable>
                </View>
              </View>
            ) : null}

            <View style={styles.runningFooter}>
              <Button
                title="Finalizar antes"
                variant="ghost"
                size="sm"
                onPress={handleCancelRunning}
              />
            </View>
          </View>
        </View>
      ) : null}

      {stage === "SAVING" ? (
        <View style={styles.centerContainer}>
          <View
            style={[
              styles.card,
              { backgroundColor: brand.surface, borderColor: brand.border, boxShadow: shadows.card },
            ]}
          >
            <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
              Guardando evaluación...
            </ThemedText>
            <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
              Sincronizando episodios de visión fluctuante y parpadeos en la base local.
            </ThemedText>
          </View>
        </View>
      ) : null}

      {stage === "COMPLETED" && savedSession ? (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View
            style={[
              styles.heroSummary,
              { backgroundColor: brand.secondarySoft, borderColor: brand.border },
            ]}
          >
            <CompletionBadge accent={brand.secondary} accentSoft={brand.surface} />
            <ThemedText variant="title" style={{ color: brand.secondary, textAlign: "center" }}>
              ¡Visual Stability Test completado!
            </ThemedText>
            <ThemedText variant="subhead" style={{ color: brand.textPrimary, textAlign: "center" }}>
              Sesión guardada para {savedSession.profileCode} (
              {Math.round(savedSession.actualDurationMs / 1000)} s).
            </ThemedText>
          </View>

          {savedSession.blinkSummary.lowQualityWarning ? (
            <View style={[styles.noticeBox, { backgroundColor: brand.warningSoft }]}>
              <ThemedText variant="subhead" style={{ color: brand.warning }}>
                Aviso de calidad: el rostro se mantuvo visible el{" "}
                {Math.round(savedSession.blinkSummary.trackingValidRatio * 100)}% del tiempo.
                Recomendamos repetir con mejor luz o encuadre para uso clínico.
              </ThemedText>
            </View>
          ) : null}

          <View
            style={[
              styles.card,
              { backgroundColor: brand.surface, borderColor: brand.border, boxShadow: shadows.card },
            ]}
          >
            <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
              Estabilidad visual (visión fluctuante)
            </ThemedText>

            {savedSession.stabilitySummary && savedSession.stabilitySummary.episodesCount > 0 ? (
              <>
                <View style={styles.metricsGrid}>
                  <SummaryTile
                    label="Episodios"
                    value={String(savedSession.stabilitySummary.episodesCount)}
                    accent={brand.secondary}
                  />
                  <SummaryTile
                    label="1ª borrosidad"
                    value={formatMsAsFriendlyDuration(
                      savedSession.stabilitySummary.timeToFirstBlurMs,
                    )}
                    accent={brand.textPrimary}
                  />
                  <SummaryTile
                    label="Mejoraron al parpadear"
                    value={`${savedSession.stabilitySummary.improvedEpisodesCount}/${savedSession.stabilitySummary.episodesCount} (${Math.round(savedSession.stabilitySummary.improvedAfterBlinkPct ?? 0)}%)`}
                    accent={brand.success}
                  />
                  <SummaryTile
                    label="Recuperación media"
                    value={formatMsAsFriendlyDuration(savedSession.stabilitySummary.meanRecoveryMs)}
                    accent={brand.primary}
                  />
                </View>
                <View style={[styles.metaStrip, { backgroundColor: brand.canvas }]}>
                  <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                    Sincronización cámara: {linkedEpisodesCount} de{" "}
                    {savedSession.stabilitySummary.episodesCount} episodios vinculados a un parpadeo
                    detectado
                  </ThemedText>
                </View>
              </>
            ) : (
              <View style={[styles.metaStrip, { backgroundColor: brand.successSoft }]}>
                <ThemedText variant="subhead" style={{ color: brand.success, textAlign: "center" }}>
                  No reportaste episodios de visión borrosa durante toda la prueba.
                </ThemedText>
              </View>
            )}
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: brand.surface, borderColor: brand.border, boxShadow: shadows.card },
            ]}
          >
            <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
              Parpadeo registrado en paralelo
            </ThemedText>

            <View style={styles.metricsGrid}>
              <SummaryTile
                label="Total parpadeos"
                value={String(savedSession.blinkSummary.totalBlinks)}
                accent={brand.textPrimary}
              />
              <SummaryTile
                label="Parpadeos / min"
                value={savedSession.blinkSummary.blinksPerMin.toFixed(1)}
                accent={brand.primary}
              />
              <SummaryTile
                label="Completos"
                value={`${savedSession.blinkSummary.completeBlinks} (${Math.round(savedSession.blinkSummary.completePct)}%)`}
                accent={brand.success}
              />
              <SummaryTile
                label="Incompletos"
                value={`${savedSession.blinkSummary.incompleteBlinks} (${Math.round(savedSession.blinkSummary.incompletePct)}%)`}
                accent={brand.warning}
              />
            </View>

            <View style={[styles.metaStrip, { backgroundColor: brand.canvas }]}>
              <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
                Duración media:{" "}
                {savedSession.blinkSummary.meanDurationMs !== null
                  ? `${savedSession.blinkSummary.meanDurationMs} ms`
                  : "—"}{" "}
                · Tracking válido: {Math.round(savedSession.blinkSummary.trackingValidRatio * 100)}%
                · {savedSession.avgFps.toFixed(1)} FPS
              </ThemedText>
            </View>
          </View>

          <View style={styles.completedActions}>
            <Button
              title="Ver detalle y exportar"
              variant="primary"
              size="lg"
              onPress={() =>
                router.replace({ pathname: "/session/[id]", params: { id: savedSession.id } })
              }
            />
            <Button
              title="Ver en Historial"
              variant="secondary"
              onPress={() => router.replace("/(tabs)/history")}
            />
            <Button
              title="Volver al Inicio"
              variant="ghost"
              onPress={() => router.replace("/(tabs)")}
            />
          </View>
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

function StepLine({ number, text }: { number: string; text: string }) {
  const brand = useBrandColors();
  return (
    <View style={styles.stepRow}>
      <View style={[styles.stepNumber, { backgroundColor: brand.secondarySoft }]}>
        <ThemedText variant="caption" style={{ color: brand.secondary, fontWeight: "700" }}>
          {number}
        </ThemedText>
      </View>
      <ThemedText variant="subhead" style={[styles.stepText, { color: brand.textSecondary }]}>
        {text}
      </ThemedText>
    </View>
  );
}

function SummaryTile({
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
    <View style={[styles.summaryTile, { backgroundColor: brand.canvas, borderColor: brand.border }]}>
      <ThemedText
        variant="stat"
        style={{ color: accent, textAlign: "center", fontSize: 22, lineHeight: 26 }}
      >
        {value}
      </ThemedText>
      <ThemedText variant="caption" style={{ color: brand.textSecondary, textAlign: "center" }}>
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    padding: spacing.mdLg,
  },
  scrollContent: {
    padding: spacing.mdLg,
    gap: spacing.lg,
  },
  setupIntro: {
    gap: spacing.smMd,
  },
  profilePillBar: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  profileDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
  howItWorksStrip: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.sm,
  },
  setupSection: {
    gap: spacing.smMd,
  },
  noticeBox: {
    padding: spacing.smMd,
    borderRadius: radius.md,
    borderCurve: "continuous",
  },
  card: {
    padding: spacing.mdLg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.smMd,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.smMd,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  stepText: {
    flex: 1,
  },
  optionStack: {
    gap: spacing.sm,
  },
  stimulusOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderCurve: "continuous",
  },
  stimulusOptionText: {
    flex: 1,
    gap: 3,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  durationTrack: {
    flexDirection: "row",
    padding: 4,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    gap: 4,
  },
  durationChip: {
    flex: 1,
    paddingVertical: spacing.smMd,
    borderRadius: radius.md,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  blurButtonTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  cameraVisibleWrapper: {
    height: 280,
    marginHorizontal: spacing.mdLg,
    marginTop: spacing.md,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 2,
    overflow: "hidden",
    position: "relative",
  },
  cameraHeadlessWrapper: {
    position: "absolute",
    width: 1,
    height: 1,
    opacity: 0,
    overflow: "hidden",
  },
  cameraFill: {
    flex: 1,
  },
  cameraOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.smMd,
  },
  framingBadge: {
    position: "absolute",
    top: spacing.smMd,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
  },
  faceGuideOval: {
    width: 150,
    height: 190,
    borderRadius: 95,
    borderWidth: 2,
    borderStyle: "dashed",
    marginTop: spacing.lg,
  },
  calibrationContent: {
    padding: spacing.mdLg,
    gap: spacing.md,
  },
  calibrationActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  runningContainer: {
    flex: 1,
    paddingHorizontal: spacing.mdLg,
    paddingTop: spacing.smMd,
    paddingBottom: spacing.smMd,
    gap: spacing.smMd,
  },
  runningHeader: {
    gap: spacing.sm,
  },
  runningTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  liveDotBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
  progressTrack: {
    height: 8,
    borderRadius: radius.full,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: radius.full,
  },
  statusBanner: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderCurve: "continuous",
  },
  stimulusZone: {
    flex: 1,
  },
  interactionZone: {
    gap: spacing.sm,
  },
  observingControls: {
    gap: spacing.xs,
  },
  blurPrimaryButton: {
    minHeight: 72,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  episodePanel: {
    padding: spacing.md,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 2,
    gap: spacing.smMd,
  },
  episodePanelHeader: {
    gap: 4,
    alignItems: "center",
  },
  recoveryTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  linkedPill: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.full,
  },
  recoveryButtonsRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  recoveryButton: {
    flex: 1,
    minHeight: 60,
    paddingVertical: spacing.smMd,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  runningFooter: {
    alignItems: "center",
  },
  heroSummary: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    gap: spacing.sm,
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  summaryTile: {
    flexBasis: "47%",
    flexGrow: 1,
    padding: spacing.md,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    gap: 4,
  },
  metaStrip: {
    padding: spacing.smMd,
    borderRadius: radius.md,
    borderCurve: "continuous",
    alignItems: "center",
  },
  completedActions: {
    gap: spacing.smMd,
  },
});
