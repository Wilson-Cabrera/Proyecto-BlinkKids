import {
  correctionImpliesGlasses,
  resolveVisionCorrection,
} from "../../core/profile-context.ts";
import type {
  DailyScreenHours,
  EyeDropsUsage,
  EyeSymptom,
  PrimaryScreenDevice,
  Profile,
  VisionCorrection,
} from "../../core/types.ts";
import type { SqlDatabase } from "../driver.ts";
import { generateUuid } from "../id.ts";

export interface CreateProfileInput {
  id?: string;
  code: string;
  ageYears: number;
  sex?: Profile["sex"];
  wearsGlasses?: boolean;
  visionCorrection?: VisionCorrection;
  dailyScreenHours?: DailyScreenHours;
  primaryDevice?: PrimaryScreenDevice;
  eyeSymptoms?: EyeSymptom[];
  eyeDropsUsage?: EyeDropsUsage;
  notes?: string;
}

export interface UpdateProfileInput {
  code?: string;
  ageYears?: number;
  sex?: Profile["sex"] | null;
  wearsGlasses?: boolean;
  visionCorrection?: VisionCorrection;
  dailyScreenHours?: DailyScreenHours | null;
  primaryDevice?: PrimaryScreenDevice | null;
  eyeSymptoms?: EyeSymptom[] | null;
  eyeDropsUsage?: EyeDropsUsage | null;
  notes?: string | null;
}

export interface ProfileWithStats extends Profile {
  sessionsCount: number;
  lastSessionAtIso: string | null;
}

interface ProfileRow {
  id: string;
  code: string;
  age_years: number;
  sex: Profile["sex"] | null;
  wears_glasses: number;
  vision_correction: VisionCorrection | null;
  daily_screen_hours: DailyScreenHours | null;
  primary_device: PrimaryScreenDevice | null;
  eye_symptoms_json: string | null;
  eye_drops_usage: EyeDropsUsage | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface ProfileWithStatsRow extends ProfileRow {
  sessions_count: number;
  last_session_at: string | null;
}

function parseEyeSymptomsJson(raw: string | null): EyeSymptom[] | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return undefined;
    return parsed as EyeSymptom[];
  } catch {
    return undefined;
  }
}

function normalizeEyeSymptoms(symptoms: EyeSymptom[] | null | undefined): EyeSymptom[] | undefined {
  if (!symptoms || symptoms.length === 0) return undefined;
  const unique = Array.from(new Set(symptoms));
  return unique.length > 0 ? unique : undefined;
}

function mapProfileRow(row: ProfileRow): Profile {
  const visionCorrection = resolveVisionCorrection(
    row.vision_correction ?? undefined,
    row.wears_glasses === 1,
  );
  const eyeSymptoms = parseEyeSymptomsJson(row.eye_symptoms_json);

  const profile: Profile = {
    id: row.id,
    code: row.code,
    ageYears: row.age_years,
    sex: row.sex ?? undefined,
    wearsGlasses: correctionImpliesGlasses(visionCorrection),
    visionCorrection,
    dailyScreenHours: row.daily_screen_hours ?? undefined,
    primaryDevice: row.primary_device ?? undefined,
    eyeSymptoms,
    eyeDropsUsage: row.eye_drops_usage ?? undefined,
    notes: row.notes ?? undefined,
    createdAtIso: row.created_at,
    updatedAtIso: row.updated_at,
  };

  return profile;
}

function normalizeCode(code: string): string {
  const trimmed = code.trim();
  if (!trimmed) {
    throw new Error("El nombre o apodo del perfil es obligatorio.");
  }
  return trimmed;
}

function normalizeAge(ageYears: number): number {
  if (!Number.isInteger(ageYears) || ageYears < 1 || ageYears > 120) {
    throw new Error("La edad debe ser un número entero válido.");
  }
  return ageYears;
}

function normalizeNotes(notes: string | null | undefined): string | null {
  if (notes === null || notes === undefined) return null;
  const trimmed = notes.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function createProfile(
  db: SqlDatabase,
  input: CreateProfileInput,
  nowIso = new Date().toISOString(),
): Promise<Profile> {
  const id = input.id ?? generateUuid();
  const code = normalizeCode(input.code);
  const ageYears = normalizeAge(input.ageYears);
  const sex = input.sex ?? null;
  const visionCorrection = resolveVisionCorrection(input.visionCorrection, input.wearsGlasses);
  const wearsGlasses = correctionImpliesGlasses(visionCorrection) ? 1 : 0;
  const dailyScreenHours = input.dailyScreenHours ?? null;
  const primaryDevice = input.primaryDevice ?? null;
  const eyeSymptoms = normalizeEyeSymptoms(input.eyeSymptoms);
  const eyeSymptomsJson = eyeSymptoms ? JSON.stringify(eyeSymptoms) : null;
  const eyeDropsUsage = input.eyeDropsUsage ?? null;
  const notes = normalizeNotes(input.notes);

  await db.runAsync(
    `INSERT INTO profiles (
      id, code, age_years, sex, wears_glasses, vision_correction,
      daily_screen_hours, primary_device, eye_symptoms_json, eye_drops_usage,
      notes, created_at, updated_at, synced_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [
      id,
      code,
      ageYears,
      sex,
      wearsGlasses,
      visionCorrection,
      dailyScreenHours,
      primaryDevice,
      eyeSymptomsJson,
      eyeDropsUsage,
      notes,
      nowIso,
      nowIso,
    ],
  );

  return {
    id,
    code,
    ageYears,
    sex: sex ?? undefined,
    wearsGlasses: wearsGlasses === 1,
    visionCorrection,
    dailyScreenHours: dailyScreenHours ?? undefined,
    primaryDevice: primaryDevice ?? undefined,
    eyeSymptoms,
    eyeDropsUsage: eyeDropsUsage ?? undefined,
    notes: notes ?? undefined,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };
}

export async function getProfileById(db: SqlDatabase, id: string): Promise<Profile | null> {
  const row = await db.getFirstAsync<ProfileRow>(
    `SELECT
       id, code, age_years, sex, wears_glasses, vision_correction,
       daily_screen_hours, primary_device, eye_symptoms_json, eye_drops_usage,
       notes, created_at, updated_at
     FROM profiles
     WHERE id = ?`,
    [id],
  );
  return row ? mapProfileRow(row) : null;
}

export async function listProfiles(db: SqlDatabase): Promise<Profile[]> {
  const rows = await db.getAllAsync<ProfileRow>(
    `SELECT
       id, code, age_years, sex, wears_glasses, vision_correction,
       daily_screen_hours, primary_device, eye_symptoms_json, eye_drops_usage,
       notes, created_at, updated_at
     FROM profiles
     ORDER BY updated_at DESC, created_at DESC`,
  );
  return rows.map(mapProfileRow);
}

export async function listProfilesWithStats(db: SqlDatabase): Promise<ProfileWithStats[]> {
  const rows = await db.getAllAsync<ProfileWithStatsRow>(
    `SELECT
       p.id,
       p.code,
       p.age_years,
       p.sex,
       p.wears_glasses,
       p.vision_correction,
       p.daily_screen_hours,
       p.primary_device,
       p.eye_symptoms_json,
       p.eye_drops_usage,
       p.notes,
       p.created_at,
       p.updated_at,
       COUNT(s.id) AS sessions_count,
       MAX(s.started_at) AS last_session_at
     FROM profiles p
     LEFT JOIN sessions s ON s.profile_id = p.id
     GROUP BY p.id
     ORDER BY COALESCE(MAX(s.started_at), p.updated_at) DESC, p.created_at DESC`,
  );

  return rows.map((row) => ({
    ...mapProfileRow(row),
    sessionsCount: Number(row.sessions_count ?? 0),
    lastSessionAtIso: row.last_session_at ?? null,
  }));
}

export async function updateProfile(
  db: SqlDatabase,
  id: string,
  patch: UpdateProfileInput,
  nowIso = new Date().toISOString(),
): Promise<Profile | null> {
  const existing = await getProfileById(db, id);
  if (!existing) {
    return null;
  }

  const code = patch.code !== undefined ? normalizeCode(patch.code) : existing.code;
  const ageYears = patch.ageYears !== undefined ? normalizeAge(patch.ageYears) : existing.ageYears;
  const sex = patch.sex === undefined ? (existing.sex ?? null) : patch.sex;

  const visionCorrection: VisionCorrection =
    patch.visionCorrection !== undefined
      ? patch.visionCorrection
      : patch.wearsGlasses !== undefined
        ? patch.wearsGlasses
          ? existing.visionCorrection === "contacts" || existing.visionCorrection === "both"
            ? "both"
            : "glasses"
          : existing.visionCorrection === "both"
            ? "contacts"
            : existing.visionCorrection === "contacts"
              ? "contacts"
              : "none"
        : existing.visionCorrection;

  const wearsGlasses = correctionImpliesGlasses(visionCorrection) ? 1 : 0;
  const dailyScreenHours =
    patch.dailyScreenHours === undefined
      ? (existing.dailyScreenHours ?? null)
      : patch.dailyScreenHours;
  const primaryDevice =
    patch.primaryDevice === undefined ? (existing.primaryDevice ?? null) : patch.primaryDevice;
  const eyeSymptoms =
    patch.eyeSymptoms === undefined
      ? existing.eyeSymptoms
      : normalizeEyeSymptoms(patch.eyeSymptoms);
  const eyeSymptomsJson = eyeSymptoms ? JSON.stringify(eyeSymptoms) : null;
  const eyeDropsUsage =
    patch.eyeDropsUsage === undefined ? (existing.eyeDropsUsage ?? null) : patch.eyeDropsUsage;
  const notes =
    patch.notes === undefined ? normalizeNotes(existing.notes) : normalizeNotes(patch.notes);

  await db.runAsync(
    `UPDATE profiles
     SET code = ?, age_years = ?, sex = ?, wears_glasses = ?, vision_correction = ?,
         daily_screen_hours = ?, primary_device = ?, eye_symptoms_json = ?, eye_drops_usage = ?,
         notes = ?, updated_at = ?, synced_at = NULL
     WHERE id = ?`,
    [
      code,
      ageYears,
      sex,
      wearsGlasses,
      visionCorrection,
      dailyScreenHours,
      primaryDevice,
      eyeSymptomsJson,
      eyeDropsUsage,
      notes,
      nowIso,
      id,
    ],
  );

  return {
    id,
    code,
    ageYears,
    sex: sex ?? undefined,
    wearsGlasses: wearsGlasses === 1,
    visionCorrection,
    dailyScreenHours: dailyScreenHours ?? undefined,
    primaryDevice: primaryDevice ?? undefined,
    eyeSymptoms,
    eyeDropsUsage: eyeDropsUsage ?? undefined,
    notes: notes ?? undefined,
    createdAtIso: existing.createdAtIso,
    updatedAtIso: nowIso,
  };
}

export async function deleteProfile(db: SqlDatabase, id: string): Promise<boolean> {
  const result = await db.runAsync("DELETE FROM profiles WHERE id = ?", [id]);
  return result.changes > 0;
}
