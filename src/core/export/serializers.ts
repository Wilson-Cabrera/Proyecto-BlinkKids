import { resolveVisionCorrection } from "../profile-context.ts";
import { buildSynchronizedTimeline } from "../sync/timeline.ts";
import type { SessionRecord } from "../types.ts";

function csvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const SUMMARY_HEADERS = [
  "session_id",
  "profile_code",
  "age_years",
  "wears_glasses",
  "session_type",
  "stimulus_id",
  "started_at_iso",
  "actual_duration_ms",
  "device_platform",
  "avg_fps",
  "tracking_valid_ratio",
  "low_quality_warning",
  "total_blinks",
  "blinks_per_min",
  "complete_blinks",
  "incomplete_blinks",
  "complete_pct",
  "incomplete_pct",
  "mean_blink_duration_ms",
  "median_blink_duration_ms",
  "prolonged_closures_count",
  "time_to_first_blur_ms",
  "blur_episodes_count",
  "improved_after_blink_pct",
  "mean_recovery_ms",
  "median_recovery_ms",
  "vision_correction",
  "daily_screen_hours",
  "primary_device",
  "eye_symptoms",
  "eye_drops_usage",
] as const;

export function serializeSessionsSummaryCsv(sessions: SessionRecord[]): string {
  const lines: string[] = [SUMMARY_HEADERS.join(",")];

  for (const s of sessions) {
    const b = s.blinkSummary;
    const st = s.stabilitySummary;
    const row = [
      s.id,
      s.profileCode,
      s.profileAgeYears,
      s.profileWearsGlasses ? 1 : 0,
      s.sessionType,
      s.stimulusId,
      s.startedAtIso,
      s.actualDurationMs,
      s.devicePlatform,
      s.avgFps,
      b.trackingValidRatio,
      b.lowQualityWarning ? 1 : 0,
      b.totalBlinks,
      b.blinksPerMin,
      b.completeBlinks,
      b.incompleteBlinks,
      b.completePct,
      b.incompletePct,
      b.meanDurationMs,
      b.medianDurationMs,
      b.prolongedClosuresCount,
      st?.timeToFirstBlurMs ?? null,
      st?.episodesCount ?? null,
      st?.improvedAfterBlinkPct ?? null,
      st?.meanRecoveryMs ?? null,
      st?.medianRecoveryMs ?? null,
      resolveVisionCorrection(s.profileVisionCorrection, s.profileWearsGlasses),
      s.profileDailyScreenHours ?? null,
      s.profilePrimaryDevice ?? null,
      s.profileEyeSymptoms && s.profileEyeSymptoms.length > 0
        ? s.profileEyeSymptoms.join("|")
        : null,
      s.profileEyeDropsUsage ?? null,
    ].map(csvCell);

    lines.push(row.join(","));
  }

  return `${lines.join("\n")}\n`;
}

const TIMELINE_HEADERS = [
  "session_id",
  "timestamp_ms",
  "event_kind",
  "event_id",
  "duration_ms",
  "peak_closure_mean",
  "episode_index",
  "linked_blink_event_id",
] as const;

export function serializeSessionTimelineCsv(session: SessionRecord): string {
  const timeline = buildSynchronizedTimeline(session.blinkEvents, session.stabilityEpisodes);
  const lines: string[] = [TIMELINE_HEADERS.join(",")];

  for (const entry of timeline) {
    const row = [
      session.id,
      entry.timestampMs,
      entry.kind,
      entry.eventId,
      entry.durationMs,
      entry.peakClosureMean,
      entry.episodeIndex,
      entry.linkedBlinkEventId,
    ].map(csvCell);
    lines.push(row.join(","));
  }

  return `${lines.join("\n")}\n`;
}

export function serializeSessionJson(session: SessionRecord): string {
  return JSON.stringify(
    {
      schemaVersion: "1.0.0",
      exportedAtIso: new Date().toISOString(),
      session,
      synchronizedTimeline: buildSynchronizedTimeline(
        session.blinkEvents,
        session.stabilityEpisodes,
      ),
    },
    null,
    2,
  );
}
