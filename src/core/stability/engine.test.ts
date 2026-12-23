import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { BlinkEvent } from "../types.ts";
import { VisualStabilityEngine } from "./engine.ts";

describe("VisualStabilityEngine", () => {
  it("tracks multiple episodes, links camera blinks, and calculates summary metrics", () => {
    const engine = new VisualStabilityEngine();
    assert.equal(engine.getState(), "OBSERVING");

    // Episode 1: blur at 15s, camera blink completes at 16.2s, clarity recovered at 17.0s
    engine.reportBlur(15_000);
    assert.equal(engine.getState(), "PROMPT_BLINK");

    const blink1: BlinkEvent = {
      id: "blink-5",
      seqIndex: 5,
      startMs: 16_000,
      peakMs: 16_100,
      endMs: 16_200,
      durationMs: 200,
      peakClosureLeft: 0.92,
      peakClosureRight: 0.9,
      peakClosureMean: 0.91,
      classification: "complete",
    };

    const linked = engine.onCameraBlinkDetected(blink1);
    assert.equal(linked, true);
    assert.equal(engine.getState(), "AWAITING_RECOVERY");

    const ep1 = engine.reportRecovery(17_000, true);
    assert.ok(ep1);
    assert.equal(ep1.linkedBlinkEventId, "blink-5");
    assert.equal(ep1.subjectiveRecoveryMs, 800);
    assert.equal(engine.getState(), "OBSERVING");

    // Episode 2: blur at 40s, camera missed blink -> manual fallback, child says still blurry
    engine.reportBlur(40_000);
    engine.advanceToRecoveryQuestion();
    const ep2 = engine.reportRecovery(42_500, false);
    assert.ok(ep2);
    assert.equal(ep2.linkedBlinkEventId, null);
    assert.equal(ep2.recoveredClarity, false);
    assert.equal(ep2.subjectiveRecoveryMs, 2500);

    const summary = engine.getSummary();
    assert.equal(summary.timeToFirstBlurMs, 15_000);
    assert.equal(summary.episodesCount, 2);
    assert.equal(summary.improvedEpisodesCount, 1);
    assert.equal(summary.improvedAfterBlinkPct, 50);
    assert.equal(summary.meanRecoveryMs, 800);
    assert.equal(summary.medianRecoveryMs, 800);
  });
});
