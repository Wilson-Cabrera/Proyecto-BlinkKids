import type {
  BlinkClassification,
  BlinkEvent,
  BlinkMetricsSummary,
  CalibrationProfile,
  EyeClosureSample,
} from "../types.ts";
import { LOW_TRACKING_QUALITY_THRESHOLD } from "./config.ts";

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/**
 * Normalizes a raw vision closure score against a user's open/closed baseline.
 */
export function normalizeClosure(raw: number, baselineOpen: number, baselineClosed: number): number {
  const span = baselineClosed - baselineOpen;
  if (span <= 0.1) {
    return clamp01(raw);
  }
  return clamp01((raw - baselineOpen) / span);
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  const total = values.reduce((acc, v) => acc + v, 0);
  return total / values.length;
}

export interface BlinkDetectorOptions {
  calibration: CalibrationProfile;
  idGenerator?: (seqIndex: number) => string;
}

interface ActiveBlinkState {
  startMs: number;
  peakMs: number;
  peakLeft: number;
  peakRight: number;
  peakMean: number;
}

/**
 * Adaptive EMA time constant (ms) for real-time camera streams (24-60 FPS).
 * Light enough to preserve fast incomplete blink peaks while suppressing 1-frame jitter.
 */
const SMOOTHING_TAU_MS = 16;

/** Only apply temporal EMA when consecutive frames arrive within 60 ms (>= ~16 FPS). */
const MAX_SMOOTHING_DT_MS = 60;

/**
 * Tolerate brief tracking dropouts (e.g. 1-2 frames of glasses glare at peak closure)
 * before discarding an in-progress blink candidate.
 */
const MAX_BLINK_FACE_GAP_MS = 100;

/**
 * Streaming hysteresis blink detector.
 * Processes eye closure samples sequentially in O(1) time and memory per frame.
 */
export class BlinkDetector {
  private readonly calibration: CalibrationProfile;
  private readonly idGenerator: (seqIndex: number) => string;

  private activeBlink: ActiveBlinkState | null = null;
  private readonly events: BlinkEvent[] = [];
  private prolongedClosuresCount = 0;

  private totalFrames = 0;
  private validFrames = 0;
  private firstTimestampMs: number | null = null;
  private lastTimestampMs: number | null = null;
  private trackedDurationMs = 0;
  private lastValidFrameMs: number | null = null;

  private smoothedLeft: number | null = null;
  private smoothedRight: number | null = null;

  constructor(options: BlinkDetectorOptions) {
    this.calibration = options.calibration;
    this.idGenerator = options.idGenerator ?? ((seq) => `blink-${seq}`);
  }

  /**
   * Feeds a single camera frame sample. Returns a finalized BlinkEvent if a blink just completed.
   */
  public pushSample(sample: EyeClosureSample): BlinkEvent | null {
    const t = Math.max(0, Math.round(sample.timestampMs));
    this.totalFrames += 1;

    if (this.firstTimestampMs === null) {
      this.firstTimestampMs = t;
    }
    this.lastTimestampMs = t;

    const hasValidEyes =
      sample.faceDetected && sample.rawLeft !== null && sample.rawRight !== null;

    if (!hasValidEyes) {
      const gapMs = this.lastValidFrameMs !== null ? t - this.lastValidFrameMs : Infinity;
      if (gapMs > MAX_BLINK_FACE_GAP_MS) {
        // Extended face loss: cancel any half-open transient and reset temporal filter
        this.activeBlink = null;
        this.lastValidFrameMs = null;
        this.smoothedLeft = null;
        this.smoothedRight = null;
      }
      return null;
    }

    this.validFrames += 1;
    const prevValidMs = this.lastValidFrameMs;
    const dt = prevValidMs !== null && t >= prevValidMs ? t - prevValidMs : null;

    if (dt !== null && dt <= 500) {
      this.trackedDurationMs += dt;
    }
    this.lastValidFrameMs = t;

    const rawNormLeft = normalizeClosure(
      sample.rawLeft!,
      this.calibration.baselineOpenLeft,
      this.calibration.baselineClosedLeft,
    );
    const rawNormRight = normalizeClosure(
      sample.rawRight!,
      this.calibration.baselineOpenRight,
      this.calibration.baselineClosedRight,
    );

    let normLeft = rawNormLeft;
    let normRight = rawNormRight;

    if (
      dt !== null &&
      dt > 0 &&
      dt <= MAX_SMOOTHING_DT_MS &&
      this.smoothedLeft !== null &&
      this.smoothedRight !== null
    ) {
      const alpha = 1 - Math.exp(-dt / SMOOTHING_TAU_MS);
      normLeft = alpha * rawNormLeft + (1 - alpha) * this.smoothedLeft;
      normRight = alpha * rawNormRight + (1 - alpha) * this.smoothedRight;
    }

    this.smoothedLeft = normLeft;
    this.smoothedRight = normRight;
    const closureMean = (normLeft + normRight) / 2;

    const { thresholds } = this.calibration;

    if (this.activeBlink === null) {
      if (closureMean >= thresholds.startThreshold) {
        this.activeBlink = {
          startMs: t,
          peakMs: t,
          peakLeft: normLeft,
          peakRight: normRight,
          peakMean: closureMean,
        };
      }
      return null;
    }

    if (closureMean > this.activeBlink.peakMean) {
      this.activeBlink.peakMean = closureMean;
      this.activeBlink.peakMs = t;
    }
    if (normLeft > this.activeBlink.peakLeft) {
      this.activeBlink.peakLeft = normLeft;
    }
    if (normRight > this.activeBlink.peakRight) {
      this.activeBlink.peakRight = normRight;
    }

    if (closureMean <= thresholds.endThreshold) {
      const candidate = this.activeBlink;
      this.activeBlink = null;
      return this.finalizeCandidate(candidate, t);
    }

    return null;
  }

  private finalizeCandidate(candidate: ActiveBlinkState, endMs: number): BlinkEvent | null {
    const { thresholds } = this.calibration;
    const durationMs = endMs - candidate.startMs;

    if (durationMs < thresholds.minDurationMs) {
      return null;
    }

    if (durationMs > thresholds.maxDurationMs) {
      this.prolongedClosuresCount += 1;
      return null;
    }

    if (candidate.peakMean < thresholds.incompleteMinPeak) {
      return null;
    }

    const classification: BlinkClassification =
      candidate.peakMean >= thresholds.completeMinPeak ? "complete" : "incomplete";

    const seqIndex = this.events.length + 1;
    const event: BlinkEvent = {
      id: this.idGenerator(seqIndex),
      seqIndex,
      startMs: candidate.startMs,
      peakMs: candidate.peakMs,
      endMs,
      durationMs,
      peakClosureLeft: Number(candidate.peakLeft.toFixed(4)),
      peakClosureRight: Number(candidate.peakRight.toFixed(4)),
      peakClosureMean: Number(candidate.peakMean.toFixed(4)),
      classification,
    };

    this.events.push(event);
    return event;
  }

  public getEvents(): BlinkEvent[] {
    return [...this.events];
  }

  public getSummary(explicitTotalDurationMs?: number): BlinkMetricsSummary {
    const totalBlinks = this.events.length;
    const completeBlinks = this.events.filter((e) => e.classification === "complete").length;
    const incompleteBlinks = totalBlinks - completeBlinks;

    const completePct = totalBlinks > 0 ? Number(((completeBlinks / totalBlinks) * 100).toFixed(2)) : 0;
    const incompletePct =
      totalBlinks > 0 ? Number(((incompleteBlinks / totalBlinks) * 100).toFixed(2)) : 0;

    const inferredDurationMs =
      this.firstTimestampMs !== null && this.lastTimestampMs !== null
        ? Math.max(0, this.lastTimestampMs - this.firstTimestampMs)
        : 0;
    const totalDurationMs = explicitTotalDurationMs ?? inferredDurationMs;

    const effectiveMinutes = this.trackedDurationMs / 60_000;
    const blinksPerMin =
      effectiveMinutes > 0 ? Number((totalBlinks / effectiveMinutes).toFixed(2)) : 0;

    const durations = this.events.map((e) => e.durationMs);
    const meanDur = mean(durations);
    const medianDur = median(durations);

    const trackingValidRatio =
      this.totalFrames > 0 ? Number((this.validFrames / this.totalFrames).toFixed(4)) : 0;

    return {
      totalBlinks,
      completeBlinks,
      incompleteBlinks,
      completePct,
      incompletePct,
      blinksPerMin,
      meanDurationMs: meanDur !== null ? Number(meanDur.toFixed(1)) : null,
      medianDurationMs: medianDur !== null ? Number(medianDur.toFixed(1)) : null,
      prolongedClosuresCount: this.prolongedClosuresCount,
      trackedDurationMs: this.trackedDurationMs,
      totalDurationMs,
      trackingValidRatio,
      lowQualityWarning: trackingValidRatio < LOW_TRACKING_QUALITY_THRESHOLD,
    };
  }
}
