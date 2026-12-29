export type SessionType = "blink_analysis" | "visual_stability";

export type BlinkClassification = "complete" | "incomplete";

export type DevicePlatform = "android" | "ios" | "web";

export interface BlinkThresholds {
  /** Normalized closure (0..1) where a blink begins. Default: 0.20 */
  startThreshold: number;
  /** Normalized closure (0..1) where a blink ends (hysteresis). Default: 0.15 */
  endThreshold: number;
  /** Minimum peak closure to count as an incomplete blink. Default: 0.25 */
  incompleteMinPeak: number;
  /** Minimum peak closure to classify as a complete blink. Default: 0.80 */
  completeMinPeak: number;
  /** Minimum physiological blink duration in ms. Default: 50 */
  minDurationMs: number;
  /** Maximum standard blink duration in ms (longer = prolonged closure). Default: 1000 */
  maxDurationMs: number;
}

export interface CalibrationProfile {
  /** Baseline raw closure when eyes are naturally open (0..1). */
  baselineOpenLeft: number;
  baselineOpenRight: number;
  /** Baseline raw closure at full voluntary blink (0..1). */
  baselineClosedLeft: number;
  baselineClosedRight: number;
  calibratedAtIso: string;
  thresholds: BlinkThresholds;
}

export interface EyeClosureSample {
  /** Session-relative timestamp in milliseconds (t >= 0). */
  timestampMs: number;
  /** Raw closure signal from vision engine for left eye (0..1), null if face lost. */
  rawLeft: number | null;
  /** Raw closure signal from vision engine for right eye (0..1), null if face lost. */
  rawRight: number | null;
  /** Whether face landmarks were validly tracked on this frame. */
  faceDetected: boolean;
}

export interface BlinkEvent {
  id: string;
  seqIndex: number;
  startMs: number;
  peakMs: number;
  endMs: number;
  durationMs: number;
  peakClosureLeft: number;
  peakClosureRight: number;
  peakClosureMean: number;
  classification: BlinkClassification;
}

export interface BlinkMetricsSummary {
  totalBlinks: number;
  completeBlinks: number;
  incompleteBlinks: number;
  completePct: number;
  incompletePct: number;
  /** Blinks per minute computed over valid face-tracked time. */
  blinksPerMin: number;
  meanDurationMs: number | null;
  medianDurationMs: number | null;
  prolongedClosuresCount: number;
  trackedDurationMs: number;
  totalDurationMs: number;
  trackingValidRatio: number;
  lowQualityWarning: boolean;
}

export type StabilityState = "OBSERVING" | "PROMPT_BLINK" | "AWAITING_RECOVERY";

export interface StabilityEpisode {
  id: string;
  episodeIndex: number;
  blurReportedMs: number;
  blinkPromptShownMs: number;
  linkedBlinkEventId: string | null;
  linkedBlinkEndMs: number | null;
  linkedBlinkClassification: BlinkClassification | null;
  recoveryReportedMs: number;
  recoveredClarity: boolean;
  subjectiveRecoveryMs: number;
}

export interface StabilityMetricsSummary {
  timeToFirstBlurMs: number | null;
  episodesCount: number;
  improvedEpisodesCount: number;
  improvedAfterBlinkPct: number | null;
  meanRecoveryMs: number | null;
  medianRecoveryMs: number | null;
}

export type VisionCorrection = "none" | "glasses" | "contacts" | "both";

export type DailyScreenHours = "under_2h" | "2_to_4h" | "4_to_6h" | "over_6h";

export type PrimaryScreenDevice = "phone" | "tablet" | "computer" | "tv_console";

export type EyeSymptom =
  | "dryness_burning"
  | "blurry_vision"
  | "eye_rubbing"
  | "red_eyes"
  | "fatigue_headache";

export type EyeDropsUsage = "none" | "artificial_tears" | "other_treatment";

export interface Profile {
  id: string;
  code: string;
  ageYears: number;
  sex?: "F" | "M" | "other" | "unspecified";
  wearsGlasses: boolean;
  visionCorrection: VisionCorrection;
  dailyScreenHours?: DailyScreenHours;
  primaryDevice?: PrimaryScreenDevice;
  eyeSymptoms?: EyeSymptom[];
  eyeDropsUsage?: EyeDropsUsage;
  notes?: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface SessionRecord {
  id: string;
  profileId: string;
  profileCode: string;
  profileAgeYears: number;
  profileWearsGlasses: boolean;
  profileVisionCorrection?: VisionCorrection;
  profileDailyScreenHours?: DailyScreenHours;
  profilePrimaryDevice?: PrimaryScreenDevice;
  profileEyeSymptoms?: EyeSymptom[];
  profileEyeDropsUsage?: EyeDropsUsage;
  sessionType: SessionType;
  stimulusId: string;
  plannedDurationMs: number;
  actualDurationMs: number;
  startedAtIso: string;
  endedAtIso: string;
  devicePlatform: DevicePlatform;
  deviceModel?: string;
  avgFps: number;
  calibration: CalibrationProfile;
  blinkSummary: BlinkMetricsSummary;
  stabilitySummary: StabilityMetricsSummary | null;
  blinkEvents: BlinkEvent[];
  stabilityEpisodes: StabilityEpisode[];
}

export type TimelineEventKind =
  | "blink_complete"
  | "blink_incomplete"
  | "blur_reported"
  | "blink_prompt"
  | "clarity_recovered"
  | "clarity_not_recovered";

export interface TimelineEntry {
  timestampMs: number;
  kind: TimelineEventKind;
  eventId: string;
  durationMs: number | null;
  peakClosureMean: number | null;
  episodeIndex: number | null;
  linkedBlinkEventId: string | null;
}
