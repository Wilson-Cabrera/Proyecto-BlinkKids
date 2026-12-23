import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createDefaultCalibration } from "../blink/config.ts";
import type { SessionRecord } from "../types.ts";
import {
  serializeSessionJson,
  serializeSessionsSummaryCsv,
  serializeSessionTimelineCsv,
} from "./serializers.ts";

const sampleSession: SessionRecord = {
  id: "sess-001",
  profileId: "prof-001",
  profileCode: "BK-001",
  profileAgeYears: 11,
  profileWearsGlasses: true,
  sessionType: "visual_stability",
  stimulusId: "optotypes-v1",
  plannedDurationMs: 120_000,
  actualDurationMs: 120_000,
  startedAtIso: "2026-12-23T12:00:00.000Z",
  endedAtIso: "2026-12-23T12:02:00.000Z",
  devicePlatform: "android",
  avgFps: 30,
  calibration: createDefaultCalibration("2026-12-23T11:59:50.000Z"),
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
    trackingValidRatio: 0.98,
    lowQualityWarning: false,
  },
  stabilitySummary: {
    timeToFirstBlurMs: 15_000,
    episodesCount: 1,
    improvedEpisodesCount: 1,
    improvedAfterBlinkPct: 100,
    meanRecoveryMs: 800,
    medianRecoveryMs: 800,
  },
  blinkEvents: [
    {
      id: "blink-1",
      seqIndex: 1,
      startMs: 5_000,
      peakMs: 5_090,
      endMs: 5_180,
      durationMs: 180,
      peakClosureLeft: 0.55,
      peakClosureRight: 0.53,
      peakClosureMean: 0.54,
      classification: "incomplete",
    },
    {
      id: "blink-2",
      seqIndex: 2,
      startMs: 16_000,
      peakMs: 16_100,
      endMs: 16_200,
      durationMs: 200,
      peakClosureLeft: 0.91,
      peakClosureRight: 0.93,
      peakClosureMean: 0.92,
      classification: "complete",
    },
  ],
  stabilityEpisodes: [
    {
      id: "episode-1",
      episodeIndex: 1,
      blurReportedMs: 15_000,
      blinkPromptShownMs: 15_000,
      linkedBlinkEventId: "blink-2",
      linkedBlinkEndMs: 16_200,
      linkedBlinkClassification: "complete",
      recoveryReportedMs: 17_000,
      recoveredClarity: true,
      subjectiveRecoveryMs: 800,
    },
  ],
};

describe("Export serializers", () => {
  it("exports summary CSV with header and clinical fields", () => {
    const csv = serializeSessionsSummaryCsv([sampleSession]);
    const lines = csv.trim().split("\n");
    assert.equal(lines.length, 2);
    assert.match(lines[0], /^session_id,profile_code,age_years/);
    assert.match(lines[1], /^sess-001,BK-001,11,1,visual_stability/);
  });

  it("exports synchronized timeline CSV ordered by timestamp_ms", () => {
    const csv = serializeSessionTimelineCsv(sampleSession);
    const lines = csv.trim().split("\n");
    // 1 header + 2 blinks + 1 blur + 1 recovery = 5 lines
    assert.equal(lines.length, 5);
    assert.match(lines[1], /^sess-001,5000,blink_incomplete/);
    assert.match(lines[2], /^sess-001,15000,blur_reported/);
    assert.match(lines[3], /^sess-001,16000,blink_complete/);
    assert.match(lines[4], /^sess-001,17000,clarity_recovered/);
  });

  it("exports valid JSON bundle with synchronizedTimeline", () => {
    const parsed = JSON.parse(serializeSessionJson(sampleSession));
    assert.equal(parsed.schemaVersion, "1.0.0");
    assert.equal(parsed.session.id, "sess-001");
    assert.equal(parsed.synchronizedTimeline.length, 4);
  });
});
