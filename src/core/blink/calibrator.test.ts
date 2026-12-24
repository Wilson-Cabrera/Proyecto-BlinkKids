import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BlinkCalibrator, evaluateFaceFraming } from "./calibrator.ts";

describe("BlinkCalibrator", () => {
  it("evaluates face framing issues clearly", () => {
    assert.equal(evaluateFaceFraming({ faceDetected: false, brightness: 0.6 }).code, "no_face");
    assert.equal(evaluateFaceFraming({ faceDetected: true, brightness: 0.15 }).code, "low_light");
    assert.equal(
      evaluateFaceFraming({ faceDetected: true, brightness: 0.5, faceWidthRatio: 0.14 }).code,
      "too_far",
    );
    assert.equal(
      evaluateFaceFraming({ faceDetected: true, brightness: 0.5, faceWidthRatio: 0.72 }).code,
      "too_close",
    );
    assert.equal(
      evaluateFaceFraming({
        faceDetected: true,
        brightness: 0.5,
        faceWidthRatio: 0.38,
        faceCenterX: 0.1,
        faceCenterY: 0.5,
      }).code,
      "off_center",
    );
    assert.equal(
      evaluateFaceFraming({
        faceDetected: true,
        brightness: 0.5,
        faceWidthRatio: 0.38,
        faceCenterX: 0.5,
        faceCenterY: 0.5,
      }).ok,
      true,
    );
  });

  it("completes framing, open baseline (resilient to accidental blink), and 3 guided blinks", () => {
    const calibrator = new BlinkCalibrator({
      framingHoldMs: 500,
      openDurationMs: 1000,
      guidedBlinksTarget: 3,
    });

    const goodFrame = {
      faceDetected: true,
      brightness: 0.6,
      faceWidthRatio: 0.36,
      faceCenterX: 0.5,
      faceCenterY: 0.5,
    };

    // 1. Hold framing for 500ms
    for (let t = 0; t <= 500; t += 100) {
      calibrator.pushSample({ ...goodFrame, timestampMs: t, rawLeft: 0.08, rawRight: 0.1 });
    }
    assert.equal(calibrator.getSnapshot().phase, "OPEN_BASELINE");

    // 2. Open baseline for 1000ms, including 1 accidental brief blink spike that should be ignored
    for (let t = 600; t <= 1600; t += 100) {
      const spike = t === 1100;
      calibrator.pushSample({
        ...goodFrame,
        timestampMs: t,
        rawLeft: spike ? 0.85 : 0.08,
        rawRight: spike ? 0.85 : 0.1,
      });
    }
    assert.equal(calibrator.getSnapshot().phase, "GUIDED_BLINKS");

    // 3. Perform 3 full voluntary blinks
    const blinkStarts = [2000, 3000, 4000];
    const peaks = [
      [0.86, 0.88],
      [0.9, 0.92],
      [0.88, 0.9],
    ];

    blinkStarts.forEach((start, idx) => {
      calibrator.pushSample({ ...goodFrame, timestampMs: start, rawLeft: 0.45, rawRight: 0.45 });
      calibrator.pushSample({
        ...goodFrame,
        timestampMs: start + 100,
        rawLeft: peaks[idx][0],
        rawRight: peaks[idx][1],
      });
      calibrator.pushSample(
        { ...goodFrame, timestampMs: start + 220, rawLeft: 0.1, rawRight: 0.1 },
        "2026-12-24T12:10:00.000Z",
      );
    });

    const snap = calibrator.getSnapshot();
    assert.equal(snap.phase, "COMPLETE");
    assert.equal(snap.guidedBlinksCompleted, 3);
    assert.ok(snap.result);
    assert.equal(snap.result.baselineOpenLeft, 0.08);
    assert.equal(snap.result.baselineOpenRight, 0.1);
    assert.equal(snap.result.baselineClosedLeft, 0.88);
    assert.equal(snap.result.baselineClosedRight, 0.9);
  });
});
