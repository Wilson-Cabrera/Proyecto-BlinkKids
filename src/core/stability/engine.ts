import { mean, median } from "../blink/detector.ts";
import type {
  BlinkEvent,
  StabilityEpisode,
  StabilityMetricsSummary,
  StabilityState,
} from "../types.ts";

interface PendingEpisode {
  episodeIndex: number;
  blurReportedMs: number;
  blinkPromptShownMs: number;
  linkedBlinkEvent: BlinkEvent | null;
}

export interface VisualStabilityEngineOptions {
  idGenerator?: (episodeIndex: number) => string;
}

/**
 * Deterministic state machine for the Blink Kids Visual Stability Test.
 * Synchronizes subjective blur/recovery actions with real-time camera BlinkEvents.
 */
export class VisualStabilityEngine {
  private state: StabilityState = "OBSERVING";
  private pending: PendingEpisode | null = null;
  private readonly episodes: StabilityEpisode[] = [];
  private readonly idGenerator: (episodeIndex: number) => string;

  constructor(options: VisualStabilityEngineOptions = {}) {
    this.idGenerator = options.idGenerator ?? ((idx) => `episode-${idx}`);
  }

  public getState(): StabilityState {
    return this.state;
  }

  public getPendingEpisode(): Readonly<PendingEpisode> | null {
    return this.pending ? { ...this.pending } : null;
  }

  /**
   * Step 1: Child taps "Se ve borroso".
   */
  public reportBlur(timestampMs: number): void {
    if (this.state !== "OBSERVING") {
      return;
    }
    const t = Math.max(0, Math.round(timestampMs));
    this.pending = {
      episodeIndex: this.episodes.length + 1,
      blurReportedMs: t,
      blinkPromptShownMs: t,
      linkedBlinkEvent: null,
    };
    this.state = "PROMPT_BLINK";
  }

  /**
   * Step 2 (camera-driven): Camera detects a blink while prompting the child to blink.
   * Links the real blink and advances to AWAITING_RECOVERY.
   */
  public onCameraBlinkDetected(blink: BlinkEvent): boolean {
    if (this.state !== "PROMPT_BLINK" || !this.pending) {
      return false;
    }
    if (blink.endMs < this.pending.blinkPromptShownMs) {
      return false;
    }
    this.pending.linkedBlinkEvent = blink;
    this.state = "AWAITING_RECOVERY";
    return true;
  }

  /**
   * Step 2 (fallback): Advances to AWAITING_RECOVERY if camera missed the blink
   * or child manually confirms they blinked.
   */
  public advanceToRecoveryQuestion(): void {
    if (this.state === "PROMPT_BLINK" && this.pending) {
      this.state = "AWAITING_RECOVERY";
    }
  }

  /**
   * Step 3: Child answers whether visual clarity recovered after blinking.
   */
  public reportRecovery(timestampMs: number, recoveredClarity: boolean): StabilityEpisode | null {
    if ((this.state !== "AWAITING_RECOVERY" && this.state !== "PROMPT_BLINK") || !this.pending) {
      return null;
    }

    const t = Math.max(0, Math.round(timestampMs));
    const referenceMs = this.pending.linkedBlinkEvent
      ? this.pending.linkedBlinkEvent.endMs
      : this.pending.blinkPromptShownMs;
    const subjectiveRecoveryMs = Math.max(0, t - referenceMs);

    const episode: StabilityEpisode = {
      id: this.idGenerator(this.pending.episodeIndex),
      episodeIndex: this.pending.episodeIndex,
      blurReportedMs: this.pending.blurReportedMs,
      blinkPromptShownMs: this.pending.blinkPromptShownMs,
      linkedBlinkEventId: this.pending.linkedBlinkEvent?.id ?? null,
      linkedBlinkEndMs: this.pending.linkedBlinkEvent?.endMs ?? null,
      linkedBlinkClassification: this.pending.linkedBlinkEvent?.classification ?? null,
      recoveryReportedMs: t,
      recoveredClarity,
      subjectiveRecoveryMs,
    };

    this.episodes.push(episode);
    this.pending = null;
    this.state = "OBSERVING";
    return episode;
  }

  public getEpisodes(): StabilityEpisode[] {
    return [...this.episodes];
  }

  public getSummary(): StabilityMetricsSummary {
    const episodesCount = this.episodes.length;
    if (episodesCount === 0) {
      return {
        timeToFirstBlurMs: null,
        episodesCount: 0,
        improvedEpisodesCount: 0,
        improvedAfterBlinkPct: null,
        meanRecoveryMs: null,
        medianRecoveryMs: null,
      };
    }

    const improvedEpisodes = this.episodes.filter((ep) => ep.recoveredClarity);
    const improvedEpisodesCount = improvedEpisodes.length;
    const improvedAfterBlinkPct = Number(((improvedEpisodesCount / episodesCount) * 100).toFixed(2));

    const recoveryTimes = improvedEpisodes.map((ep) => ep.subjectiveRecoveryMs);
    const meanRec = mean(recoveryTimes);
    const medianRec = median(recoveryTimes);

    return {
      timeToFirstBlurMs: this.episodes[0].blurReportedMs,
      episodesCount,
      improvedEpisodesCount,
      improvedAfterBlinkPct,
      meanRecoveryMs: meanRec !== null ? Number(meanRec.toFixed(1)) : null,
      medianRecoveryMs: medianRec !== null ? Number(medianRec.toFixed(1)) : null,
    };
  }
}
