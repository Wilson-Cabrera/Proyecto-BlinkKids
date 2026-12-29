import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { describe, it } from "node:test";
import { createDefaultCalibration } from "../core/blink/config.ts";
import { BlinkDetector } from "../core/blink/detector.ts";
import {
  serializeSessionJson,
  serializeSessionsSummaryCsv,
  serializeSessionTimelineCsv,
} from "../core/export/serializers.ts";
import { VisualStabilityEngine } from "../core/stability/engine.ts";
import type { SessionRecord } from "../core/types.ts";
import type { SqlBindValue, SqlDatabase, SqlRunResult } from "./driver.ts";
import { generateUuid } from "./id.ts";
import {
  createProfile,
  deleteProfile,
  getProfileById,
  listProfiles,
  listProfilesWithStats,
  updateProfile,
} from "./repositories/profiles.ts";
import {
  deleteSession,
  getSessionById,
  listFullSessions,
  listSessionSummaries,
  saveSession,
} from "./repositories/sessions.ts";
import {
  DEFAULT_RESEARCH_SETTINGS,
  getActiveProfileId,
  getResearchSettings,
  resetResearchSettings,
  saveResearchSettings,
  setActiveProfileId,
} from "./repositories/settings.ts";
import { CURRENT_SCHEMA_VERSION, getSchemaVersion, migrateDatabase } from "./schema.ts";

function createInMemorySqliteDb(): { db: SqlDatabase; close: () => void } {
  const raw = new DatabaseSync(":memory:");

  const db: SqlDatabase = {
    async execAsync(source: string): Promise<void> {
      raw.exec(source);
    },
    async runAsync(source: string, params: SqlBindValue[] = []): Promise<SqlRunResult> {
      const stmt = raw.prepare(source);
      const res = stmt.run(...params);
      return {
        changes: Number(res.changes),
        lastInsertRowId: Number(res.lastInsertRowid),
      };
    },
    async getFirstAsync<T>(source: string, params: SqlBindValue[] = []): Promise<T | null> {
      const stmt = raw.prepare(source);
      const row = stmt.get(...params);
      return (row as T | undefined) ?? null;
    },
    async getAllAsync<T>(source: string, params: SqlBindValue[] = []): Promise<T[]> {
      const stmt = raw.prepare(source);
      return stmt.all(...params) as T[];
    },
    async withTransactionAsync(task: () => Promise<void>): Promise<void> {
      raw.exec("BEGIN IMMEDIATE");
      try {
        await task();
        raw.exec("COMMIT");
      } catch (error) {
        raw.exec("ROLLBACK");
        throw error;
      }
    },
  };

  return {
    db,
    close: () => raw.close(),
  };
}

describe("Local SQLite database layer", () => {
  it("runs migrations idempotently and sets user_version", async () => {
    const { db, close } = createInMemorySqliteDb();
    try {
      assert.equal(await getSchemaVersion(db), 0);

      const v1 = await migrateDatabase(db);
      assert.equal(v1, CURRENT_SCHEMA_VERSION);
      assert.equal(await getSchemaVersion(db), CURRENT_SCHEMA_VERSION);

      // Re-running migrations must be a safe no-op
      const v2 = await migrateDatabase(db);
      assert.equal(v2, CURRENT_SCHEMA_VERSION);
    } finally {
      close();
    }
  });

  it("creates, updates, lists with stats, and deletes profiles", async () => {
    const { db, close } = createInMemorySqliteDb();
    try {
      await migrateDatabase(db);

      const p1 = await createProfile(
        db,
        {
          code: "  Sofía  ",
          ageYears: 10,
          sex: "F",
          visionCorrection: "both",
          dailyScreenHours: "2_to_4h",
          primaryDevice: "tablet",
          eyeSymptoms: ["dryness_burning", "eye_rubbing"],
          eyeDropsUsage: "artificial_tears",
          notes: "Control semestral",
        },
        "2026-12-24T10:00:00.000Z",
      );

      assert.equal(p1.code, "Sofía");
      assert.equal(p1.wearsGlasses, true);
      assert.equal(p1.visionCorrection, "both");
      assert.equal(p1.dailyScreenHours, "2_to_4h");
      assert.equal(p1.primaryDevice, "tablet");
      assert.deepEqual(p1.eyeSymptoms, ["dryness_burning", "eye_rubbing"]);
      assert.equal(p1.eyeDropsUsage, "artificial_tears");

      const fetched = await getProfileById(db, p1.id);
      assert.deepEqual(fetched, p1);

      const updated = await updateProfile(
        db,
        p1.id,
        {
          ageYears: 11,
          visionCorrection: "contacts",
          dailyScreenHours: "4_to_6h",
          eyeSymptoms: null,
          notes: "",
        },
        "2026-12-24T11:00:00.000Z",
      );
      assert.ok(updated);
      assert.equal(updated.ageYears, 11);
      assert.equal(updated.wearsGlasses, false);
      assert.equal(updated.visionCorrection, "contacts");
      assert.equal(updated.dailyScreenHours, "4_to_6h");
      assert.equal(updated.eyeSymptoms, undefined);
      assert.equal(updated.notes, undefined);

      const list = await listProfiles(db);
      assert.equal(list.length, 1);

      const stats = await listProfilesWithStats(db);
      assert.equal(stats[0].sessionsCount, 0);
      assert.equal(stats[0].lastSessionAtIso, null);

      const deleted = await deleteProfile(db, p1.id);
      assert.equal(deleted, true);
      assert.equal(await getProfileById(db, p1.id), null);

      await assert.rejects(() =>
        createProfile(db, { code: "   ", ageYears: 9, wearsGlasses: false }),
      );
    } finally {
      close();
    }
  });

  it("persists synchronized blink and visual stability sessions, exports cleanly, and cascades deletes", async () => {
    const { db, close } = createInMemorySqliteDb();
    try {
      await migrateDatabase(db);

      const profile = await createProfile(db, {
        code: "BK-042",
        ageYears: 13,
        sex: "M",
        wearsGlasses: true,
        dailyScreenHours: "4_to_6h",
        primaryDevice: "phone",
        eyeSymptoms: ["blurry_vision"],
        eyeDropsUsage: "none",
      });

      const calibration = createDefaultCalibration("2026-12-24T12:00:00.000Z");
      calibration.baselineOpenLeft = 0;
      calibration.baselineOpenRight = 0;
      calibration.baselineClosedLeft = 1;
      calibration.baselineClosedRight = 1;

      const detector = new BlinkDetector({ calibration });
      const stability = new VisualStabilityEngine();

      // Feed frames and a synchronized stability episode
      detector.pushSample({ timestampMs: 0, rawLeft: 0.05, rawRight: 0.05, faceDetected: true });
      detector.pushSample({ timestampMs: 1000, rawLeft: 0.05, rawRight: 0.05, faceDetected: true });

      stability.reportBlur(1500);
      detector.pushSample({ timestampMs: 1600, rawLeft: 0.4, rawRight: 0.4, faceDetected: true });
      detector.pushSample({ timestampMs: 1700, rawLeft: 0.92, rawRight: 0.9, faceDetected: true });
      const blink = detector.pushSample({
        timestampMs: 1800,
        rawLeft: 0.05,
        rawRight: 0.05,
        faceDetected: true,
      });
      assert.ok(blink);
      assert.equal(stability.onCameraBlinkDetected(blink), true);
      const episode = stability.reportRecovery(2100, true);
      assert.ok(episode);

      const rawSession: SessionRecord = {
        id: "non-uuid-temp-id",
        profileId: profile.id,
        profileCode: profile.code,
        profileAgeYears: profile.ageYears,
        profileWearsGlasses: profile.wearsGlasses,
        profileVisionCorrection: profile.visionCorrection,
        profileDailyScreenHours: profile.dailyScreenHours,
        profilePrimaryDevice: profile.primaryDevice,
        profileEyeSymptoms: profile.eyeSymptoms,
        profileEyeDropsUsage: profile.eyeDropsUsage,
        sessionType: "visual_stability",
        stimulusId: "letters-age-13-17",
        plannedDurationMs: 120_000,
        actualDurationMs: 2_500,
        startedAtIso: "2026-12-24T12:00:00.000Z",
        endedAtIso: "2026-12-24T12:00:02.500Z",
        devicePlatform: "android",
        deviceModel: "Pixel Test",
        avgFps: 29.8,
        calibration,
        blinkSummary: detector.getSummary(2_500),
        stabilitySummary: stability.getSummary(),
        blinkEvents: detector.getEvents(),
        stabilityEpisodes: stability.getEpisodes(),
      };

      // Save first session (verifying non-UUID IDs are safely remapped while preserving FK link)
      const saved1 = await saveSession(db, rawSession);
      assert.notEqual(saved1.id, "non-uuid-temp-id");
      assert.equal(saved1.stabilityEpisodes[0].linkedBlinkEventId, saved1.blinkEvents[0].id);

      // Saving a second session generated by default detectors must NOT collide on blink-1/episode-1
      const saved2 = await saveSession(db, {
        ...rawSession,
        id: generateUuid(),
        startedAtIso: "2026-12-24T12:05:00.000Z",
        endedAtIso: "2026-12-24T12:05:02.500Z",
      });
      assert.notEqual(saved1.blinkEvents[0].id, saved2.blinkEvents[0].id);

      const loaded = await getSessionById(db, saved1.id);
      assert.deepEqual(loaded, saved1);

      const summaries = await listSessionSummaries(db, { profileId: profile.id });
      assert.equal(summaries.length, 2);
      assert.equal(summaries[0].id, saved2.id); // Most recent first

      const fullList = await listFullSessions(db, { profileId: profile.id });
      const summaryCsv = serializeSessionsSummaryCsv(fullList);
      assert.match(summaryCsv, /BK-042/);
      assert.equal(summaryCsv.trim().split("\n").length, 3); // header + 2 rows

      const timelineCsv = serializeSessionTimelineCsv(loaded!);
      assert.match(timelineCsv, /blur_reported/);
      assert.match(timelineCsv, /blink_complete/);
      assert.match(timelineCsv, /clarity_recovered/);

      const exportedJson = JSON.parse(serializeSessionJson(loaded!));
      assert.equal(exportedJson.session.id, saved1.id);

      // Profile stats reflect both sessions
      const profileStats = await listProfilesWithStats(db);
      assert.equal(profileStats[0].sessionsCount, 2);
      assert.equal(profileStats[0].lastSessionAtIso, "2026-12-24T12:05:00.000Z");

      // Delete single session
      assert.equal(await deleteSession(db, saved2.id), true);
      assert.equal((await listSessionSummaries(db)).length, 1);

      // Cascade delete via profile removes remaining session and child events
      await deleteProfile(db, profile.id);
      assert.equal(await getSessionById(db, saved1.id), null);
      const orphanBlinks = await db.getFirstAsync<{ cnt: number }>(
        "SELECT COUNT(*) AS cnt FROM blink_events",
      );
      assert.equal(orphanBlinks?.cnt, 0);
    } finally {
      close();
    }
  });

  it("persists active profile and research settings with fallback to defaults", async () => {
    const { db, close } = createInMemorySqliteDb();
    try {
      await migrateDatabase(db);

      assert.equal(await getActiveProfileId(db), null);
      assert.deepEqual(await getResearchSettings(db), DEFAULT_RESEARCH_SETTINGS);

      const profileId = generateUuid();
      await setActiveProfileId(db, profileId);
      assert.equal(await getActiveProfileId(db), profileId);

      const custom = {
        ...DEFAULT_RESEARCH_SETTINGS,
        blinkThresholds: {
          ...DEFAULT_RESEARCH_SETTINGS.blinkThresholds,
          completeMinPeak: 0.75,
        },
        defaultBlinkDurationSec: 180,
      };
      await saveResearchSettings(db, custom);
      const loaded = await getResearchSettings(db);
      assert.equal(loaded.blinkThresholds.completeMinPeak, 0.75);
      assert.equal(loaded.defaultBlinkDurationSec, 180);

      const reset = await resetResearchSettings(db);
      assert.deepEqual(reset, DEFAULT_RESEARCH_SETTINGS);
      assert.deepEqual(await getResearchSettings(db), DEFAULT_RESEARCH_SETTINGS);
    } finally {
      close();
    }
  });
});
