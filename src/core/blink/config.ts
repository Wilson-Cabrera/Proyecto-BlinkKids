import type { BlinkThresholds, CalibrationProfile } from "../types.ts";

export const DEFAULT_BLINK_THRESHOLDS: BlinkThresholds = {
  startThreshold: 0.2,
  endThreshold: 0.15,
  incompleteMinPeak: 0.25,
  completeMinPeak: 0.8,
  minDurationMs: 50,
  maxDurationMs: 1000,
};

export const LOW_TRACKING_QUALITY_THRESHOLD = 0.7;

export function createDefaultCalibration(nowIso = new Date().toISOString()): CalibrationProfile {
  return {
    baselineOpenLeft: 0.05,
    baselineOpenRight: 0.05,
    baselineClosedLeft: 0.92,
    baselineClosedRight: 0.92,
    calibratedAtIso: nowIso,
    thresholds: { ...DEFAULT_BLINK_THRESHOLDS },
  };
}
