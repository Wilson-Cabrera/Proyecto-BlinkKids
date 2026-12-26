import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createDefaultCalibration } from "./config.ts";
import { BlinkDetector, normalizeClosure } from "./detector.ts";

describe("BlinkDetector", () => {
  it("normalizes eye closure against individual calibration bounds", () => {
    assert.equal(normalizeClosure(0.1, 0.1, 0.9), 0);
    assert.equal(normalizeClosure(0.9, 0.1, 0.9), 1);
    assert.equal(Number(normalizeClosure(0.5, 0.1, 0.9).toFixed(2)), 0.5);
  });

  it("classifies complete and incomplete blinks accurately and computes rates", () => {
    const calibration = createDefaultCalibration("2026-12-23T12:00:00.000Z");
    calibration.baselineOpenLeft = 0;
    calibration.baselineOpenRight = 0;
    calibration.baselineClosedLeft = 1;
    calibration.baselineClosedRight = 1;

    const detector = new BlinkDetector({ calibration });

    // Simulate 30 FPS stream over 60 seconds (just key points plus steady baseline frames)
    const feedSteadyOpen = (fromMs: number, toMs: number, stepMs = 100) => {
      for (let t = fromMs; t <= toMs; t += stepMs) {
        detector.pushSample({ timestampMs: t, rawLeft: 0.05, rawRight: 0.05, faceDetected: true });
      }
    };

    feedSteadyOpen(0, 1000);

    // 1. Complete blink (duration 200ms, peak 0.94)
    detector.pushSample({ timestampMs: 1100, rawLeft: 0.35, rawRight: 0.35, faceDetected: true });
    detector.pushSample({ timestampMs: 1200, rawLeft: 0.95, rawRight: 0.93, faceDetected: true });
    const ev1 = detector.pushSample({
      timestampMs: 1300,
      rawLeft: 0.08,
      rawRight: 0.08,
      faceDetected: true,
    });
    assert.ok(ev1);
    assert.equal(ev1.classification, "complete");
    assert.equal(ev1.durationMs, 200);
    assert.equal(ev1.peakClosureMean, 0.94);

    feedSteadyOpen(1400, 3000);

    // 2. Incomplete blink (duration 160ms, peak 0.55)
    detector.pushSample({ timestampMs: 3100, rawLeft: 0.25, rawRight: 0.25, faceDetected: true });
    detector.pushSample({ timestampMs: 3180, rawLeft: 0.56, rawRight: 0.54, faceDetected: true });
    const ev2 = detector.pushSample({
      timestampMs: 3260,
      rawLeft: 0.1,
      rawRight: 0.1,
      faceDetected: true,
    });
    assert.ok(ev2);
    assert.equal(ev2.classification, "incomplete");
    assert.equal(ev2.durationMs, 160);

    // 3. Too-fast noise spike (duration 30ms -> ignored)
    detector.pushSample({ timestampMs: 3500, rawLeft: 0.9, rawRight: 0.9, faceDetected: true });
    const noise = detector.pushSample({
      timestampMs: 3530,
      rawLeft: 0.05,
      rawRight: 0.05,
      faceDetected: true,
    });
    assert.equal(noise, null);

    // 4. Prolonged eye closure (duration 1500ms -> counted separately, not a standard blink)
    detector.pushSample({ timestampMs: 4000, rawLeft: 0.9, rawRight: 0.9, faceDetected: true });
    detector.pushSample({ timestampMs: 4400, rawLeft: 0.95, rawRight: 0.95, faceDetected: true });
    detector.pushSample({ timestampMs: 4800, rawLeft: 0.95, rawRight: 0.95, faceDetected: true });
    detector.pushSample({ timestampMs: 5200, rawLeft: 0.95, rawRight: 0.95, faceDetected: true });
    const prolonged = detector.pushSample({
      timestampMs: 5500,
      rawLeft: 0.05,
      rawRight: 0.05,
      faceDetected: true,
    });
    assert.equal(prolonged, null);

    const summary = detector.getSummary();
    assert.equal(summary.totalBlinks, 2);
    assert.equal(summary.completeBlinks, 1);
    assert.equal(summary.incompleteBlinks, 1);
    assert.equal(summary.completePct, 50);
    assert.equal(summary.incompletePct, 50);
    assert.equal(summary.meanDurationMs, 180);
    assert.equal(summary.prolongedClosuresCount, 1);
    assert.equal(summary.lowQualityWarning, false);
  });

  it("flags low tracking quality when face is lost frequently", () => {
    const calibration = createDefaultCalibration("2026-12-23T12:00:00.000Z");
    const detector = new BlinkDetector({ calibration });

    for (let i = 0; i < 10; i += 1) {
      detector.pushSample({
        timestampMs: i * 100,
        rawLeft: i < 4 ? 0.05 : null,
        rawRight: i < 4 ? 0.05 : null,
        faceDetected: i < 4,
      });
    }

    const summary = detector.getSummary();
    assert.equal(summary.trackingValidRatio, 0.4);
    assert.equal(summary.lowQualityWarning, true);
  });

  it("tolerates a brief 1-frame face dropout mid-blink (e.g. glasses glare) without losing the blink", () => {
    const calibration = createDefaultCalibration("2026-12-26T12:00:00.000Z");
    calibration.baselineOpenLeft = 0;
    calibration.baselineOpenRight = 0;
    calibration.baselineClosedLeft = 1;
    calibration.baselineClosedRight = 1;

    const detector = new BlinkDetector({ calibration });

    detector.pushSample({ timestampMs: 0, rawLeft: 0.04, rawRight: 0.04, faceDetected: true });
    detector.pushSample({ timestampMs: 33, rawLeft: 0.35, rawRight: 0.35, faceDetected: true });
    detector.pushSample({ timestampMs: 66, rawLeft: 0.92, rawRight: 0.92, faceDetected: true });
    // Single dropped frame at peak closure (33 ms gap)
    detector.pushSample({ timestampMs: 99, rawLeft: null, rawRight: null, faceDetected: false });
    detector.pushSample({ timestampMs: 132, rawLeft: 0.45, rawRight: 0.45, faceDetected: true });
    const ev = detector.pushSample({
      timestampMs: 165,
      rawLeft: 0.05,
      rawRight: 0.05,
      faceDetected: true,
    });

    assert.ok(ev);
    assert.equal(ev.classification, "complete");
    assert.equal(ev.durationMs, 132);
    assert.equal(detector.getEvents().length, 1);
  });

  it("applies light 60 FPS EMA smoothing to prevent premature blink splitting on threshold jitter", () => {
    const calibration = createDefaultCalibration("2026-12-26T12:00:00.000Z");
    calibration.baselineOpenLeft = 0;
    calibration.baselineOpenRight = 0;
    calibration.baselineClosedLeft = 1;
    calibration.baselineClosedRight = 1;

    const detector = new BlinkDetector({ calibration });

    // Realistic 60 FPS incomplete blink with a 1-frame noisy dip right below 0.15 mid-blink
    const frames: [number, number][] = [
      [0, 0.04],
      [16, 0.04],
      [32, 0.30],
      [48, 0.55],
      [64, 0.60],
      [80, 0.12], // brief 1-frame jitter dip that raw thresholding would split
      [96, 0.48],
      [112, 0.25],
      [128, 0.06],
      [144, 0.04],
    ];

    for (const [t, val] of frames) {
      detector.pushSample({ timestampMs: t, rawLeft: val, rawRight: val, faceDetected: true });
    }

    const events = detector.getEvents();
    assert.equal(events.length, 1);
    assert.equal(events[0].classification, "incomplete");
  });
});
