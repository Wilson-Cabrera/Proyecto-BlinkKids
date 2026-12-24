export { DATABASE_NAME, getDatabase } from "./client.ts";
export type { SqlBindValue, SqlDatabase, SqlRunResult } from "./driver.ts";
export { generateUuid } from "./id.ts";
export {
  DatabaseProvider,
  type DatabaseContextValue,
  useDatabase,
} from "./provider.tsx";
export {
  type CreateProfileInput,
  createProfile,
  deleteProfile,
  getProfileById,
  listProfiles,
  listProfilesWithStats,
  type ProfileWithStats,
  type UpdateProfileInput,
  updateProfile,
} from "./repositories/profiles.ts";
export {
  deleteSession,
  getSessionById,
  listFullSessions,
  type ListSessionsOptions,
  listSessionSummaries,
  saveSession,
  type SessionListItem,
} from "./repositories/sessions.ts";
export {
  DEFAULT_RESEARCH_SETTINGS,
  getActiveProfileId,
  getResearchSettings,
  type ResearchSettings,
  resetResearchSettings,
  saveResearchSettings,
  setActiveProfileId,
} from "./repositories/settings.ts";
export {
  CURRENT_SCHEMA_VERSION,
  getSchemaVersion,
  MIGRATIONS,
  migrateDatabase,
  type SchemaMigration,
} from "./schema.ts";
