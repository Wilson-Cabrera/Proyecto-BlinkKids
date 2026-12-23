import type { BlinkEvent, StabilityEpisode, TimelineEntry } from "../types.ts";

/**
 * Monotonic session clock ensuring camera frames and UI touches share
 * one drift-free millisecond axis (t = 0 at session start).
 */
export class SessionClock {
  private readonly originMs: number;
  private readonly nowProvider: () => number;

  constructor(nowProvider: () => number = () => performance.now()) {
    this.nowProvider = nowProvider;
    this.originMs = this.nowProvider();
  }

  public elapsedMs(): number {
    return Math.max(0, Math.round(this.nowProvider() - this.originMs));
  }

  public toRelativeMs(monotonicTimestampMs: number): number {
    return Math.max(0, Math.round(monotonicTimestampMs - this.originMs));
  }
}

/**
 * Builds a single chronologically sorted timeline combining camera blinks
 * and Visual Stability Test events.
 */
export function buildSynchronizedTimeline(
  blinkEvents: BlinkEvent[],
  stabilityEpisodes: StabilityEpisode[],
): TimelineEntry[] {
  const entries: TimelineEntry[] = [];

  for (const blink of blinkEvents) {
    entries.push({
      timestampMs: blink.startMs,
      kind: blink.classification === "complete" ? "blink_complete" : "blink_incomplete",
      eventId: blink.id,
      durationMs: blink.durationMs,
      peakClosureMean: blink.peakClosureMean,
      episodeIndex: null,
      linkedBlinkEventId: null,
    });
  }

  for (const ep of stabilityEpisodes) {
    entries.push({
      timestampMs: ep.blurReportedMs,
      kind: "blur_reported",
      eventId: `${ep.id}:blur`,
      durationMs: null,
      peakClosureMean: null,
      episodeIndex: ep.episodeIndex,
      linkedBlinkEventId: ep.linkedBlinkEventId,
    });

    entries.push({
      timestampMs: ep.recoveryReportedMs,
      kind: ep.recoveredClarity ? "clarity_recovered" : "clarity_not_recovered",
      eventId: `${ep.id}:recovery`,
      durationMs: ep.subjectiveRecoveryMs,
      peakClosureMean: null,
      episodeIndex: ep.episodeIndex,
      linkedBlinkEventId: ep.linkedBlinkEventId,
    });
  }

  return entries.sort((a, b) => a.timestampMs - b.timestampMs);
}
