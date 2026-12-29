import { resolveVisionCorrection } from "../../core/profile-context.ts";
import type {
  BlinkClassification,
  BlinkEvent,
  BlinkMetricsSummary,
  CalibrationProfile,
  DailyScreenHours,
  DevicePlatform,
  EyeDropsUsage,
  EyeSymptom,
  PrimaryScreenDevice,
  SessionRecord,
  SessionType,
  StabilityEpisode,
  StabilityMetricsSummary,
  VisionCorrection,
} from "../../core/types.ts";
import type { SqlBindValue, SqlDatabase } from "../driver.ts";
import { generateUuid } from "../id.ts";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

interface StoredSummaryPayload {
  blinkSummary: BlinkMetricsSummary;
  stabilitySummary: StabilityMetricsSummary | null;
}

interface SessionJoinRow {
  id: string;
  profile_id: string;
  profile_code: string;
  profile_age_years: number;
  profile_wears_glasses: number;
  profile_vision_correction: VisionCorrection | null;
  profile_daily_screen_hours: DailyScreenHours | null;
  profile_primary_device: PrimaryScreenDevice | null;
  profile_eye_symptoms_json: string | null;
  profile_eye_drops_usage: EyeDropsUsage | null;
  session_type: SessionType;
  stimulus_id: string;
  planned_duration_ms: number;
  actual_duration_ms: number;
  started_at: string;
  ended_at: string;
  device_platform: DevicePlatform;
  device_model: string | null;
  avg_fps: number;
  tracking_valid_ratio: number;
  calibration_json: string;
  summary_json: string;
}

interface BlinkEventRow {
  id: string;
  seq_index: number;
  start_ms: number;
  peak_ms: number;
  end_ms: number;
  duration_ms: number;
  peak_closure_left: number;
  peak_closure_right: number;
  peak_closure_mean: number;
  classification: BlinkClassification;
}

interface StabilityEpisodeRow {
  id: string;
  episode_index: number;
  blur_reported_ms: number;
  blink_prompt_shown_ms: number;
  linked_blink_event_id: string | null;
  linked_blink_end_ms: number | null;
  linked_blink_classification: BlinkClassification | null;
  recovery_reported_ms: number;
  recovered_clarity: number;
  subjective_recovery_ms: number;
}

export interface SessionListItem {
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
  blinkSummary: BlinkMetricsSummary;
  stabilitySummary: StabilityMetricsSummary | null;
}

export interface ListSessionsOptions {
  profileId?: string;
  sessionType?: SessionType;
  limit?: number;
}

function parseSummaryPayload(summaryJson: string): StoredSummaryPayload {
  return JSON.parse(summaryJson) as StoredSummaryPayload;
}

function parseEyeSymptoms(raw: string | null): EyeSymptom[] | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return undefined;
    return parsed as EyeSymptom[];
  } catch {
    return undefined;
  }
}

function mapSessionListItem(row: SessionJoinRow): SessionListItem {
  const { blinkSummary, stabilitySummary } = parseSummaryPayload(row.summary_json);
  const visionCorrection = resolveVisionCorrection(
    row.profile_vision_correction ?? undefined,
    row.profile_wears_glasses === 1,
  );
  const item: SessionListItem = {
    id: row.id,
    profileId: row.profile_id,
    profileCode: row.profile_code,
    profileAgeYears: row.profile_age_years,
    profileWearsGlasses: row.profile_wears_glasses === 1,
    profileVisionCorrection: visionCorrection,
    sessionType: row.session_type,
    stimulusId: row.stimulus_id,
    plannedDurationMs: row.planned_duration_ms,
    actualDurationMs: row.actual_duration_ms,
    startedAtIso: row.started_at,
    endedAtIso: row.ended_at,
    devicePlatform: row.device_platform,
    deviceModel: row.device_model ?? undefined,
    avgFps: row.avg_fps,
    blinkSummary,
    stabilitySummary,
  };
  if (row.profile_daily_screen_hours) {
    item.profileDailyScreenHours = row.profile_daily_screen_hours;
  }
  if (row.profile_primary_device) {
    item.profilePrimaryDevice = row.profile_primary_device;
  }
  const symptoms = parseEyeSymptoms(row.profile_eye_symptoms_json);
  if (symptoms) {
    item.profileEyeSymptoms = symptoms;
  }
  if (row.profile_eye_drops_usage) {
    item.profileEyeDropsUsage = row.profile_eye_drops_usage;
  }
  return item;
}

function mapBlinkEventRow(row: BlinkEventRow): BlinkEvent {
  return {
    id: row.id,
    seqIndex: row.seq_index,
    startMs: row.start_ms,
    peakMs: row.peak_ms,
    endMs: row.end_ms,
    durationMs: row.duration_ms,
    peakClosureLeft: row.peak_closure_left,
    peakClosureRight: row.peak_closure_right,
    peakClosureMean: row.peak_closure_mean,
    classification: row.classification,
  };
}

function mapStabilityEpisodeRow(row: StabilityEpisodeRow): StabilityEpisode {
  return {
    id: row.id,
    episodeIndex: row.episode_index,
    blurReportedMs: row.blur_reported_ms,
    blinkPromptShownMs: row.blink_prompt_shown_ms,
    linkedBlinkEventId: row.linked_blink_event_id,
    linkedBlinkEndMs: row.linked_blink_end_ms,
    linkedBlinkClassification: row.linked_blink_classification,
    recoveryReportedMs: row.recovery_reported_ms,
    recoveredClarity: row.recovered_clarity === 1,
    subjectiveRecoveryMs: row.subjective_recovery_ms,
  };
}

/**
 * Ensures session, blink event, and stability episode IDs are globally unique UUIDs
 * before persisting, preserving any foreign-key references between episodes and blinks.
 */
function normalizeSessionIds(session: SessionRecord): SessionRecord {
  const sessionId = isUuid(session.id) ? session.id : generateUuid();
  const blinkIdMap = new Map<string, string>();

  const blinkEvents = session.blinkEvents.map((ev) => {
    const normalizedId = isUuid(ev.id) ? ev.id : generateUuid();
    blinkIdMap.set(ev.id, normalizedId);
    return normalizedId === ev.id ? ev : { ...ev, id: normalizedId };
  });

  const stabilityEpisodes = session.stabilityEpisodes.map((ep) => {
    const normalizedId = isUuid(ep.id) ? ep.id : generateUuid();
    const mappedBlinkId =
      ep.linkedBlinkEventId !== null
        ? (blinkIdMap.get(ep.linkedBlinkEventId) ?? ep.linkedBlinkEventId)
        : null;

    if (normalizedId === ep.id && mappedBlinkId === ep.linkedBlinkEventId) {
      return ep;
    }

    return {
      ...ep,
      id: normalizedId,
      linkedBlinkEventId: mappedBlinkId,
    };
  });

  return {
    ...session,
    id: sessionId,
    blinkEvents,
    stabilityEpisodes,
  };
}

/**
 * Atomically persists a completed evaluation session together with every detected
 * blink event and visual stability episode.
 */
export async function saveSession(
  db: SqlDatabase,
  session: SessionRecord,
  nowIso = new Date().toISOString(),
): Promise<SessionRecord> {
  const normalized = normalizeSessionIds(session);
  const calibrationJson = JSON.stringify(normalized.calibration);
  const summaryJson = JSON.stringify({
    blinkSummary: normalized.blinkSummary,
    stabilitySummary: normalized.stabilitySummary,
  } satisfies StoredSummaryPayload);

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO sessions (
        id,
        profile_id,
        session_type,
        stimulus_id,
        planned_duration_ms,
        actual_duration_ms,
        started_at,
        ended_at,
        device_platform,
        device_model,
        avg_fps,
        tracking_valid_ratio,
        calibration_json,
        summary_json,
        created_at,
        updated_at,
        synced_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      [
        normalized.id,
        normalized.profileId,
        normalized.sessionType,
        normalized.stimulusId,
        normalized.plannedDurationMs,
        normalized.actualDurationMs,
        normalized.startedAtIso,
        normalized.endedAtIso,
        normalized.devicePlatform,
        normalized.deviceModel ?? null,
        normalized.avgFps,
        normalized.blinkSummary.trackingValidRatio,
        calibrationJson,
        summaryJson,
        nowIso,
        nowIso,
      ],
    );

    for (const ev of normalized.blinkEvents) {
      await db.runAsync(
        `INSERT INTO blink_events (
          id,
          session_id,
          seq_index,
          start_ms,
          peak_ms,
          end_ms,
          duration_ms,
          peak_closure_left,
          peak_closure_right,
          peak_closure_mean,
          classification
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ev.id,
          normalized.id,
          ev.seqIndex,
          ev.startMs,
          ev.peakMs,
          ev.endMs,
          ev.durationMs,
          ev.peakClosureLeft,
          ev.peakClosureRight,
          ev.peakClosureMean,
          ev.classification,
        ],
      );
    }

    for (const ep of normalized.stabilityEpisodes) {
      await db.runAsync(
        `INSERT INTO stability_episodes (
          id,
          session_id,
          episode_index,
          blur_reported_ms,
          blink_prompt_shown_ms,
          linked_blink_event_id,
          linked_blink_end_ms,
          linked_blink_classification,
          recovery_reported_ms,
          recovered_clarity,
          subjective_recovery_ms
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ep.id,
          normalized.id,
          ep.episodeIndex,
          ep.blurReportedMs,
          ep.blinkPromptShownMs,
          ep.linkedBlinkEventId,
          ep.linkedBlinkEndMs,
          ep.linkedBlinkClassification,
          ep.recoveryReportedMs,
          ep.recoveredClarity ? 1 : 0,
          ep.subjectiveRecoveryMs,
        ],
      );
    }
  });

  return normalized;
}

export async function getSessionById(db: SqlDatabase, id: string): Promise<SessionRecord | null> {
  const row = await db.getFirstAsync<SessionJoinRow>(
    `SELECT
       s.id,
       s.profile_id,
       p.code AS profile_code,
       p.age_years AS profile_age_years,
       p.wears_glasses AS profile_wears_glasses,
       p.vision_correction AS profile_vision_correction,
       p.daily_screen_hours AS profile_daily_screen_hours,
       p.primary_device AS profile_primary_device,
       p.eye_symptoms_json AS profile_eye_symptoms_json,
       p.eye_drops_usage AS profile_eye_drops_usage,
       s.session_type,
       s.stimulus_id,
       s.planned_duration_ms,
       s.actual_duration_ms,
       s.started_at,
       s.ended_at,
       s.device_platform,
       s.device_model,
       s.avg_fps,
       s.tracking_valid_ratio,
       s.calibration_json,
       s.summary_json
     FROM sessions s
     INNER JOIN profiles p ON p.id = s.profile_id
     WHERE s.id = ?`,
    [id],
  );

  if (!row) {
    return null;
  }

  const [blinkRows, stabilityRows] = await Promise.all([
    db.getAllAsync<BlinkEventRow>(
      `SELECT
         id, seq_index, start_ms, peak_ms, end_ms, duration_ms,
         peak_closure_left, peak_closure_right, peak_closure_mean, classification
       FROM blink_events
       WHERE session_id = ?
       ORDER BY seq_index ASC`,
      [id],
    ),
    db.getAllAsync<StabilityEpisodeRow>(
      `SELECT
         id, episode_index, blur_reported_ms, blink_prompt_shown_ms,
         linked_blink_event_id, linked_blink_end_ms, linked_blink_classification,
         recovery_reported_ms, recovered_clarity, subjective_recovery_ms
       FROM stability_episodes
       WHERE session_id = ?
       ORDER BY episode_index ASC`,
      [id],
    ),
  ]);

  const summaryItem = mapSessionListItem(row);
  const calibration = JSON.parse(row.calibration_json) as CalibrationProfile;

  return {
    ...summaryItem,
    calibration,
    blinkEvents: blinkRows.map(mapBlinkEventRow),
    stabilityEpisodes: stabilityRows.map(mapStabilityEpisodeRow),
  };
}

export async function listSessionSummaries(
  db: SqlDatabase,
  options: ListSessionsOptions = {},
): Promise<SessionListItem[]> {
  const conditions: string[] = [];
  const params: SqlBindValue[] = [];

  if (options.profileId) {
    conditions.push("s.profile_id = ?");
    params.push(options.profileId);
  }
  if (options.sessionType) {
    conditions.push("s.session_type = ?");
    params.push(options.sessionType);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const limitClause = options.limit && options.limit > 0 ? "LIMIT ?" : "";
  if (limitClause && options.limit) {
    params.push(options.limit);
  }

  const rows = await db.getAllAsync<SessionJoinRow>(
    `SELECT
       s.id,
       s.profile_id,
       p.code AS profile_code,
       p.age_years AS profile_age_years,
       p.wears_glasses AS profile_wears_glasses,
       p.vision_correction AS profile_vision_correction,
       p.daily_screen_hours AS profile_daily_screen_hours,
       p.primary_device AS profile_primary_device,
       p.eye_symptoms_json AS profile_eye_symptoms_json,
       p.eye_drops_usage AS profile_eye_drops_usage,
       s.session_type,
       s.stimulus_id,
       s.planned_duration_ms,
       s.actual_duration_ms,
       s.started_at,
       s.ended_at,
       s.device_platform,
       s.device_model,
       s.avg_fps,
       s.tracking_valid_ratio,
       s.calibration_json,
       s.summary_json
     FROM sessions s
     INNER JOIN profiles p ON p.id = s.profile_id
     ${whereClause}
     ORDER BY s.started_at DESC
     ${limitClause}`,
    params,
  );

  return rows.map(mapSessionListItem);
}

/**
 * Loads full sessions (including events) for bulk CSV/JSON research export.
 */
export async function listFullSessions(
  db: SqlDatabase,
  options: ListSessionsOptions = {},
): Promise<SessionRecord[]> {
  const summaries = await listSessionSummaries(db, options);
  const records: SessionRecord[] = [];
  for (const item of summaries) {
    const full = await getSessionById(db, item.id);
    if (full) {
      records.push(full);
    }
  }
  return records;
}

export async function deleteSession(db: SqlDatabase, id: string): Promise<boolean> {
  const result = await db.runAsync("DELETE FROM sessions WHERE id = ?", [id]);
  return result.changes > 0;
}
