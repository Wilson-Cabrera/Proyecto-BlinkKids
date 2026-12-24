import type { BlinkThresholds, CalibrationProfile } from "../types.ts";
import { DEFAULT_BLINK_THRESHOLDS } from "./config.ts";
import { median } from "./detector.ts";

export interface FaceFramingInput {
  faceDetected: boolean;
  brightness: number;
  faceWidthRatio?: number | null;
  faceCenterX?: number | null;
  faceCenterY?: number | null;
}

export type FramingIssueCode =
  | "ok"
  | "no_face"
  | "low_light"
  | "too_far"
  | "too_close"
  | "off_center";

export interface FaceFramingFeedback {
  ok: boolean;
  code: FramingIssueCode;
  label: string;
  tone: "ok" | "warn";
}

export function evaluateFaceFraming(frame: FaceFramingInput): FaceFramingFeedback {
  if (!frame.faceDetected) {
    return {
      ok: false,
      code: "no_face",
      label: "Buscando tu rostro... mirá hacia la cámara",
      tone: "warn",
    };
  }
  if (frame.brightness < 0.22) {
    return {
      ok: false,
      code: "low_light",
      label: "Buscá un lugar con un poco más de luz",
      tone: "warn",
    };
  }
  const widthRatio = frame.faceWidthRatio ?? 0.35;
  if (widthRatio < 0.2) {
    return {
      ok: false,
      code: "too_far",
      label: "Acercate un poquito al celular",
      tone: "warn",
    };
  }
  if (widthRatio > 0.65) {
    return {
      ok: false,
      code: "too_close",
      label: "Alejate un poquito del celular",
      tone: "warn",
    };
  }
  const cx = frame.faceCenterX ?? 0.5;
  const cy = frame.faceCenterY ?? 0.5;
  if (cx < 0.28 || cx > 0.72 || cy < 0.22 || cy > 0.78) {
    return {
      ok: false,
      code: "off_center",
      label: "Centrá tu cara dentro de la guía",
      tone: "warn",
    };
  }
  return {
    ok: true,
    code: "ok",
    label: "¡Perfecto! Quedate así",
    tone: "ok",
  };
}

export type CalibrationPhase = "FRAMING" | "OPEN_BASELINE" | "GUIDED_BLINKS" | "COMPLETE";

export interface CalibrationSampleInput extends FaceFramingInput {
  /** Monotonic timestamp in milliseconds. */
  timestampMs: number;
  rawLeft: number | null;
  rawRight: number | null;
}

export interface CalibrationSnapshot {
  phase: CalibrationPhase;
  framing: FaceFramingFeedback;
  /** Progress (0..1) of the current phase. */
  phaseProgress: number;
  guidedBlinksCompleted: number;
  guidedBlinksTarget: number;
  result: CalibrationProfile | null;
}

export interface BlinkCalibratorOptions {
  thresholds?: BlinkThresholds;
  /** Required steady framing time before open-eye baseline starts. Default: 1000 ms */
  framingHoldMs?: number;
  /** Open-eye baseline duration. Default: 2000 ms */
  openDurationMs?: number;
  /** Number of voluntary full blinks to record. Default: 3 */
  guidedBlinksTarget?: number;
}

interface ActiveGuidedBlink {
  startMs: number;
  peakLeft: number;
  peakRight: number;
  peakMean: number;
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/**
 * Computes a robust open-eye baseline using the median of the lower 75% of samples,
 * preventing an accidental blink during the open-eye window from inflating the baseline.
 */
function robustOpenBaseline(values: number[], fallback: number): number {
  if (values.length === 0) return fallback;
  const sorted = [...values].sort((a, b) => a - b);
  const keepCount = Math.max(1, Math.ceil(sorted.length * 0.75));
  const trimmed = sorted.slice(0, keepCount);
  const med = median(trimmed);
  return Number(clamp(med ?? fallback, 0, 0.45).toFixed(4));
}

/**
 * Pure TypeScript state machine implementing the Blink Kids 5–8s Pre-Test calibration:
 * 1. FRAMING (face centered, distance & light optimal for 1s)
 * 2. OPEN_BASELINE (2s natural open eyes -> individual baseline_open)
 * 3. GUIDED_BLINKS (3 natural full blinks -> individual baseline_closed)
 * 4. COMPLETE -> CalibrationProfile ready for BlinkDetector
 */
export class BlinkCalibrator {
  private readonly thresholds: BlinkThresholds;
  private readonly framingHoldMs: number;
  private readonly openDurationMs: number;
  private readonly guidedBlinksTarget: number;

  private phase: CalibrationPhase = "FRAMING";
  private framingStableSinceMs: number | null = null;
  private openPhaseStartMs: number | null = null;

  private readonly openLeftSamples: number[] = [];
  private readonly openRightSamples: number[] = [];

  private baselineOpenLeft = 0.05;
  private baselineOpenRight = 0.05;

  private activeBlink: ActiveGuidedBlink | null = null;
  private readonly blinkPeaksLeft: number[] = [];
  private readonly blinkPeaksRight: number[] = [];

  private result: CalibrationProfile | null = null;
  private lastFraming: FaceFramingFeedback = {
    ok: false,
    code: "no_face",
    label: "Buscando tu rostro... mirá hacia la cámara",
    tone: "warn",
  };
  private lastPhaseProgress = 0;

  constructor(options: BlinkCalibratorOptions = {}) {
    this.thresholds = { ...(options.thresholds ?? DEFAULT_BLINK_THRESHOLDS) };
    this.framingHoldMs = options.framingHoldMs ?? 1000;
    this.openDurationMs = options.openDurationMs ?? 2000;
    this.guidedBlinksTarget = options.guidedBlinksTarget ?? 3;
  }

  public getSnapshot(): CalibrationSnapshot {
    return {
      phase: this.phase,
      framing: this.lastFraming,
      phaseProgress: this.lastPhaseProgress,
      guidedBlinksCompleted: this.blinkPeaksLeft.length,
      guidedBlinksTarget: this.guidedBlinksTarget,
      result: this.result,
    };
  }

  public pushSample(sample: CalibrationSampleInput, nowIso = new Date().toISOString()): CalibrationSnapshot {
    const framing = evaluateFaceFraming(sample);
    this.lastFraming = framing;

    if (this.phase === "COMPLETE") {
      this.lastPhaseProgress = 1;
      return this.getSnapshot();
    }

    const t = Math.max(0, Math.round(sample.timestampMs));
    const hasEyes = sample.faceDetected && sample.rawLeft !== null && sample.rawRight !== null;

    if (this.phase === "FRAMING") {
      if (!framing.ok || !hasEyes) {
        this.framingStableSinceMs = null;
        this.lastPhaseProgress = 0;
        return this.getSnapshot();
      }
      if (this.framingStableSinceMs === null) {
        this.framingStableSinceMs = t;
      }
      const held = t - this.framingStableSinceMs;
      this.lastPhaseProgress = clamp(held / this.framingHoldMs, 0, 1);

      if (held >= this.framingHoldMs) {
        this.phase = "OPEN_BASELINE";
        this.openPhaseStartMs = t;
        this.lastPhaseProgress = 0;
      }
      return this.getSnapshot();
    }

    if (this.phase === "OPEN_BASELINE") {
      if (!hasEyes) {
        return this.getSnapshot();
      }
      if (this.openPhaseStartMs === null) {
        this.openPhaseStartMs = t;
      }
      this.openLeftSamples.push(sample.rawLeft!);
      this.openRightSamples.push(sample.rawRight!);

      const elapsed = t - this.openPhaseStartMs;
      this.lastPhaseProgress = clamp(elapsed / this.openDurationMs, 0, 1);

      if (elapsed >= this.openDurationMs && this.openLeftSamples.length >= 5) {
        this.baselineOpenLeft = robustOpenBaseline(this.openLeftSamples, 0.05);
        this.baselineOpenRight = robustOpenBaseline(this.openRightSamples, 0.05);
        this.phase = "GUIDED_BLINKS";
        this.lastPhaseProgress = 0;
      }
      return this.getSnapshot();
    }

    // GUIDED_BLINKS phase
    if (!hasEyes) {
      this.activeBlink = null;
      return this.getSnapshot();
    }

    const rawLeft = sample.rawLeft!;
    const rawRight = sample.rawRight!;
    const rawMean = (rawLeft + rawRight) / 2;
    const openMean = (this.baselineOpenLeft + this.baselineOpenRight) / 2;

    const startLevel = Math.min(0.65, openMean + 0.28);
    const endLevel = Math.min(0.45, openMean + 0.16);

    if (this.activeBlink === null) {
      if (rawMean >= startLevel) {
        this.activeBlink = {
          startMs: t,
          peakLeft: rawLeft,
          peakRight: rawRight,
          peakMean: rawMean,
        };
      }
    } else {
      if (rawLeft > this.activeBlink.peakLeft) this.activeBlink.peakLeft = rawLeft;
      if (rawRight > this.activeBlink.peakRight) this.activeBlink.peakRight = rawRight;
      if (rawMean > this.activeBlink.peakMean) this.activeBlink.peakMean = rawMean;

      if (rawMean <= endLevel) {
        const duration = t - this.activeBlink.startMs;
        if (duration >= 50 && duration <= 1800 && this.activeBlink.peakMean >= openMean + 0.32) {
          this.blinkPeaksLeft.push(this.activeBlink.peakLeft);
          this.blinkPeaksRight.push(this.activeBlink.peakRight);
        }
        this.activeBlink = null;
      }
    }

    this.lastPhaseProgress = clamp(this.blinkPeaksLeft.length / this.guidedBlinksTarget, 0, 1);

    if (this.blinkPeaksLeft.length >= this.guidedBlinksTarget) {
      const closedLeft = median(this.blinkPeaksLeft) ?? 0.9;
      const closedRight = median(this.blinkPeaksRight) ?? 0.9;

      // Ensure mathematically safe dynamic range >= 0.25 per eye
      const safeClosedLeft = Number(
        clamp(Math.max(closedLeft, this.baselineOpenLeft + 0.25), 0.35, 1.0).toFixed(4),
      );
      const safeClosedRight = Number(
        clamp(Math.max(closedRight, this.baselineOpenRight + 0.25), 0.35, 1.0).toFixed(4),
      );

      this.result = {
        baselineOpenLeft: this.baselineOpenLeft,
        baselineOpenRight: this.baselineOpenRight,
        baselineClosedLeft: safeClosedLeft,
        baselineClosedRight: safeClosedRight,
        calibratedAtIso: nowIso,
        thresholds: { ...this.thresholds },
      };
      this.phase = "COMPLETE";
      this.lastPhaseProgress = 1;
    }

    return this.getSnapshot();
  }
}
