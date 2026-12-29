import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createDefaultCalibration } from "../blink/config.ts";
import type { SessionRecord } from "../types.ts";
import { buildClinicalReportHtml } from "./pdf-report.ts";

const sampleStabilitySession: SessionRecord = {
  id: "sess-pdf-1234",
  profileId: "prof-1",
  profileCode: "BK-007 <Test>",
  profileAgeYears: 12,
  profileWearsGlasses: true,
  profileVisionCorrection: "glasses",
  profileDailyScreenHours: "4_to_6h",
  profilePrimaryDevice: "phone",
  profileEyeSymptoms: ["dryness_burning", "blurry_vision"],
  profileEyeDropsUsage: "artificial_tears",
  sessionType: "visual_stability",
  stimulusId: "sharp_letters",
  plannedDurationMs: 120_000,
  actualDurationMs: 120_000,
  startedAtIso: "2026-12-26T01:00:00.000Z",
  endedAtIso: "2026-12-26T01:02:00.000Z",
  devicePlatform: "android",
  deviceModel: "Pixel 8",
  avgFps: 30,
  calibration: createDefaultCalibration("2026-12-26T00:59:50.000Z"),
  blinkSummary: {
    totalBlinks: 2,
    completeBlinks: 1,
    incompleteBlinks: 1,
    completePct: 50,
    incompletePct: 50,
    blinksPerMin: 1,
    meanDurationMs: 190,
    medianDurationMs: 190,
    prolongedClosuresCount: 0,
    trackedDurationMs: 120_000,
    totalDurationMs: 120_000,
    trackingValidRatio: 0.96,
    lowQualityWarning: false,
  },
  stabilitySummary: {
    timeToFirstBlurMs: 20_000,
    episodesCount: 1,
    improvedEpisodesCount: 1,
    improvedAfterBlinkPct: 100,
    meanRecoveryMs: 900,
    medianRecoveryMs: 900,
  },
  blinkEvents: [
    {
      id: "b1",
      seqIndex: 1,
      startMs: 5_000,
      peakMs: 5_090,
      endMs: 5_180,
      durationMs: 180,
      peakClosureLeft: 0.9,
      peakClosureRight: 0.92,
      peakClosureMean: 0.91,
      classification: "complete",
    },
    {
      id: "b2",
      seqIndex: 2,
      startMs: 21_000,
      peakMs: 21_100,
      endMs: 21_200,
      durationMs: 200,
      peakClosureLeft: 0.55,
      peakClosureRight: 0.55,
      peakClosureMean: 0.55,
      classification: "incomplete",
    },
  ],
  stabilityEpisodes: [
    {
      id: "ep1",
      episodeIndex: 1,
      blurReportedMs: 20_000,
      blinkPromptShownMs: 20_000,
      linkedBlinkEventId: "b2",
      linkedBlinkEndMs: 21_200,
      linkedBlinkClassification: "incomplete",
      recoveryReportedMs: 22_100,
      recoveredClarity: true,
      subjectiveRecoveryMs: 900,
    },
  ],
};

describe("Clinical PDF HTML report generator", () => {
  it("renders valid clinical HTML with escaped metadata, KPIs, and vector SVG timeline", () => {
    const html = buildClinicalReportHtml(sampleStabilitySession);

    assert.match(html, /<!DOCTYPE html>/);
    assert.match(html, /BK-007 &lt;Test&gt;/);
    assert.doesNotMatch(html, /BK-007 <Test>/);
    assert.match(html, /Visual Stability Test/);
    assert.match(html, /Letras de precisión/);
    assert.match(html, /<svg[^>]+viewBox="0 0 680/);
    assert.match(html, /Recuperó nitidez/);
    assert.match(html, /14\.8 s/); // 20_000 - 5_180 = 14_820 ms since last complete blink
    assert.match(html, /4 a 6 h/);
    assert.match(html, /Celular/);
    assert.match(html, /Ardor o sequedad, Visión borrosa/);
    assert.match(html, /Lágrimas artificiales/);
    assert.match(html, /Privacidad pediátrica/);
  });
});
