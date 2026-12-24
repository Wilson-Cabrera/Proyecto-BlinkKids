import type { Profile } from "../../core/types.ts";
import type { SqlDatabase } from "../driver.ts";
import { generateUuid } from "../id.ts";

export interface CreateProfileInput {
  id?: string;
  code: string;
  ageYears: number;
  sex?: Profile["sex"];
  wearsGlasses: boolean;
  notes?: string;
}

export interface UpdateProfileInput {
  code?: string;
  ageYears?: number;
  sex?: Profile["sex"] | null;
  wearsGlasses?: boolean;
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
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface ProfileWithStatsRow extends ProfileRow {
  sessions_count: number;
  last_session_at: string | null;
}

function mapProfileRow(row: ProfileRow): Profile {
  return {
    id: row.id,
    code: row.code,
    ageYears: row.age_years,
    sex: row.sex ?? undefined,
    wearsGlasses: row.wears_glasses === 1,
    notes: row.notes ?? undefined,
    createdAtIso: row.created_at,
    updatedAtIso: row.updated_at,
  };
}

function normalizeCode(code: string): string {
  const trimmed = code.trim();
  if (!trimmed) {
    throw new Error("El nombre o código del perfil es obligatorio.");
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
  const wearsGlasses = input.wearsGlasses ? 1 : 0;
  const notes = normalizeNotes(input.notes);

  await db.runAsync(
    `INSERT INTO profiles (
      id, code, age_years, sex, wears_glasses, notes, created_at, updated_at, synced_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [id, code, ageYears, sex, wearsGlasses, notes, nowIso, nowIso],
  );

  return {
    id,
    code,
    ageYears,
    sex: sex ?? undefined,
    wearsGlasses: wearsGlasses === 1,
    notes: notes ?? undefined,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };
}

export async function getProfileById(db: SqlDatabase, id: string): Promise<Profile | null> {
  const row = await db.getFirstAsync<ProfileRow>(
    `SELECT id, code, age_years, sex, wears_glasses, notes, created_at, updated_at
     FROM profiles
     WHERE id = ?`,
    [id],
  );
  return row ? mapProfileRow(row) : null;
}

export async function listProfiles(db: SqlDatabase): Promise<Profile[]> {
  const rows = await db.getAllAsync<ProfileRow>(
    `SELECT id, code, age_years, sex, wears_glasses, notes, created_at, updated_at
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
  const wearsGlasses =
    patch.wearsGlasses !== undefined ? (patch.wearsGlasses ? 1 : 0) : existing.wearsGlasses ? 1 : 0;
  const notes =
    patch.notes === undefined ? normalizeNotes(existing.notes) : normalizeNotes(patch.notes);

  await db.runAsync(
    `UPDATE profiles
     SET code = ?, age_years = ?, sex = ?, wears_glasses = ?, notes = ?, updated_at = ?, synced_at = NULL
     WHERE id = ?`,
    [code, ageYears, sex, wearsGlasses, notes, nowIso, id],
  );

  return {
    id,
    code,
    ageYears,
    sex: sex ?? undefined,
    wearsGlasses: wearsGlasses === 1,
    notes: notes ?? undefined,
    createdAtIso: existing.createdAtIso,
    updatedAtIso: nowIso,
  };
}

export async function deleteProfile(db: SqlDatabase, id: string): Promise<boolean> {
  const result = await db.runAsync("DELETE FROM profiles WHERE id = ?", [id]);
  return result.changes > 0;
}
