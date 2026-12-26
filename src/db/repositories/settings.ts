import { DEFAULT_BLINK_THRESHOLDS } from "../../core/blink/config.ts";
import type { BlinkThresholds } from "../../core/types.ts";
import type { SqlDatabase } from "../driver.ts";

const ACTIVE_PROFILE_KEY = "active_profile_id";
const RESEARCH_SETTINGS_KEY = "research_settings";
const ONBOARDING_COMPLETED_KEY = "onboarding_completed";

export interface ResearchSettings {
  blinkThresholds: BlinkThresholds;
  defaultBlinkDurationSec: number;
  defaultStabilityDurationSec: number;
}

export const DEFAULT_RESEARCH_SETTINGS: ResearchSettings = {
  blinkThresholds: { ...DEFAULT_BLINK_THRESHOLDS },
  defaultBlinkDurationSec: 120,
  defaultStabilityDurationSec: 120,
};

interface SettingRow {
  value_json: string;
}

async function getSetting<T>(db: SqlDatabase, key: string): Promise<T | null> {
  const row = await db.getFirstAsync<SettingRow>(
    "SELECT value_json FROM app_settings WHERE key = ?",
    [key],
  );
  if (!row) {
    return null;
  }
  return JSON.parse(row.value_json) as T;
}

async function setSetting<T>(
  db: SqlDatabase,
  key: string,
  value: T,
  nowIso = new Date().toISOString(),
): Promise<void> {
  await db.runAsync(
    `INSERT INTO app_settings (key, value_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value_json = excluded.value_json,
       updated_at = excluded.updated_at`,
    [key, JSON.stringify(value), nowIso],
  );
}

export async function getActiveProfileId(db: SqlDatabase): Promise<string | null> {
  return getSetting<string | null>(db, ACTIVE_PROFILE_KEY);
}

export async function setActiveProfileId(
  db: SqlDatabase,
  profileId: string | null,
  nowIso = new Date().toISOString(),
): Promise<void> {
  await setSetting(db, ACTIVE_PROFILE_KEY, profileId, nowIso);
}

export async function getOnboardingCompleted(db: SqlDatabase): Promise<boolean> {
  const value = await getSetting<boolean>(db, ONBOARDING_COMPLETED_KEY);
  return value === true;
}

export async function setOnboardingCompleted(
  db: SqlDatabase,
  completed: boolean,
  nowIso = new Date().toISOString(),
): Promise<void> {
  await setSetting(db, ONBOARDING_COMPLETED_KEY, completed, nowIso);
}

export async function getResearchSettings(db: SqlDatabase): Promise<ResearchSettings> {
  const stored = await getSetting<Partial<ResearchSettings>>(db, RESEARCH_SETTINGS_KEY);
  if (!stored) {
    return {
      ...DEFAULT_RESEARCH_SETTINGS,
      blinkThresholds: { ...DEFAULT_BLINK_THRESHOLDS },
    };
  }

  return {
    blinkThresholds: {
      ...DEFAULT_BLINK_THRESHOLDS,
      ...(stored.blinkThresholds ?? {}),
    },
    defaultBlinkDurationSec:
      stored.defaultBlinkDurationSec ?? DEFAULT_RESEARCH_SETTINGS.defaultBlinkDurationSec,
    defaultStabilityDurationSec:
      stored.defaultStabilityDurationSec ?? DEFAULT_RESEARCH_SETTINGS.defaultStabilityDurationSec,
  };
}

export async function saveResearchSettings(
  db: SqlDatabase,
  settings: ResearchSettings,
  nowIso = new Date().toISOString(),
): Promise<ResearchSettings> {
  await setSetting(db, RESEARCH_SETTINGS_KEY, settings, nowIso);
  return settings;
}

export async function resetResearchSettings(
  db: SqlDatabase,
  nowIso = new Date().toISOString(),
): Promise<ResearchSettings> {
  const defaults: ResearchSettings = {
    ...DEFAULT_RESEARCH_SETTINGS,
    blinkThresholds: { ...DEFAULT_BLINK_THRESHOLDS },
  };
  await setSetting(db, RESEARCH_SETTINGS_KEY, defaults, nowIso);
  return defaults;
}
