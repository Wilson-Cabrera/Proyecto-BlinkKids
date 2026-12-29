import type { SqlDatabase } from "./driver.ts";

export const CURRENT_SCHEMA_VERSION = 2;

export interface SchemaMigration {
  version: number;
  name: string;
  sql: string;
}

export const MIGRATIONS: readonly SchemaMigration[] = [
  {
    version: 1,
    name: "initial_blink_kids_schema",
    sql: `
      CREATE TABLE IF NOT EXISTS profiles (
        id TEXT PRIMARY KEY NOT NULL,
        code TEXT NOT NULL,
        age_years INTEGER NOT NULL CHECK (age_years >= 1 AND age_years <= 120),
        sex TEXT CHECK (sex IS NULL OR sex IN ('F', 'M', 'other', 'unspecified')),
        wears_glasses INTEGER NOT NULL DEFAULT 0 CHECK (wears_glasses IN (0, 1)),
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        synced_at TEXT
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY NOT NULL,
        profile_id TEXT NOT NULL,
        session_type TEXT NOT NULL,
        stimulus_id TEXT NOT NULL,
        planned_duration_ms INTEGER NOT NULL,
        actual_duration_ms INTEGER NOT NULL,
        started_at TEXT NOT NULL,
        ended_at TEXT NOT NULL,
        device_platform TEXT NOT NULL,
        device_model TEXT,
        avg_fps REAL NOT NULL,
        tracking_valid_ratio REAL NOT NULL,
        calibration_json TEXT NOT NULL,
        summary_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        synced_at TEXT,
        FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS blink_events (
        id TEXT PRIMARY KEY NOT NULL,
        session_id TEXT NOT NULL,
        seq_index INTEGER NOT NULL,
        start_ms INTEGER NOT NULL,
        peak_ms INTEGER NOT NULL,
        end_ms INTEGER NOT NULL,
        duration_ms INTEGER NOT NULL,
        peak_closure_left REAL NOT NULL,
        peak_closure_right REAL NOT NULL,
        peak_closure_mean REAL NOT NULL,
        classification TEXT NOT NULL CHECK (classification IN ('complete', 'incomplete')),
        FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS stability_episodes (
        id TEXT PRIMARY KEY NOT NULL,
        session_id TEXT NOT NULL,
        episode_index INTEGER NOT NULL,
        blur_reported_ms INTEGER NOT NULL,
        blink_prompt_shown_ms INTEGER NOT NULL,
        linked_blink_event_id TEXT,
        linked_blink_end_ms INTEGER,
        linked_blink_classification TEXT CHECK (
          linked_blink_classification IS NULL OR
          linked_blink_classification IN ('complete', 'incomplete')
        ),
        recovery_reported_ms INTEGER NOT NULL,
        recovered_clarity INTEGER NOT NULL CHECK (recovered_clarity IN (0, 1)),
        subjective_recovery_ms INTEGER NOT NULL,
        FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
        FOREIGN KEY (linked_blink_event_id) REFERENCES blink_events(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY NOT NULL,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_profiles_updated
        ON profiles(updated_at DESC);

      CREATE INDEX IF NOT EXISTS idx_sessions_profile_started
        ON sessions(profile_id, started_at DESC);

      CREATE INDEX IF NOT EXISTS idx_sessions_started
        ON sessions(started_at DESC);

      CREATE INDEX IF NOT EXISTS idx_blink_events_session_seq
        ON blink_events(session_id, seq_index ASC);

      CREATE INDEX IF NOT EXISTS idx_stability_episodes_session_idx
        ON stability_episodes(session_id, episode_index ASC);
    `,
  },
  {
    version: 2,
    name: "add_profile_visual_context",
    sql: `
      ALTER TABLE profiles
        ADD COLUMN vision_correction TEXT NOT NULL DEFAULT 'none'
        CHECK (vision_correction IN ('none', 'glasses', 'contacts', 'both'));

      ALTER TABLE profiles
        ADD COLUMN daily_screen_hours TEXT
        CHECK (daily_screen_hours IS NULL OR daily_screen_hours IN ('under_2h', '2_to_4h', '4_to_6h', 'over_6h'));

      ALTER TABLE profiles
        ADD COLUMN primary_device TEXT
        CHECK (primary_device IS NULL OR primary_device IN ('phone', 'tablet', 'computer', 'tv_console'));

      ALTER TABLE profiles
        ADD COLUMN eye_symptoms_json TEXT;

      ALTER TABLE profiles
        ADD COLUMN eye_drops_usage TEXT
        CHECK (eye_drops_usage IS NULL OR eye_drops_usage IN ('none', 'artificial_tears', 'other_treatment'));

      UPDATE profiles
        SET vision_correction = 'glasses'
        WHERE wears_glasses = 1;
    `,
  },
];

interface UserVersionRow {
  user_version: number;
}

export async function getSchemaVersion(db: SqlDatabase): Promise<number> {
  const row = await db.getFirstAsync<UserVersionRow>("PRAGMA user_version");
  return row?.user_version ?? 0;
}

export async function migrateDatabase(db: SqlDatabase): Promise<number> {
  await db.execAsync("PRAGMA foreign_keys = ON;");
  await db.execAsync("PRAGMA journal_mode = WAL;");

  let currentVersion = await getSchemaVersion(db);

  for (const migration of MIGRATIONS) {
    if (migration.version <= currentVersion) {
      continue;
    }

    await db.withTransactionAsync(async () => {
      await db.execAsync(migration.sql);
      await db.execAsync(`PRAGMA user_version = ${migration.version};`);
    });

    currentVersion = migration.version;
  }

  return currentVersion;
}
