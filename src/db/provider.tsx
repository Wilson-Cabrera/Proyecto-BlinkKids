import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Profile } from "../core/types.ts";
import { getDatabase } from "./client.ts";
import type { SqlDatabase } from "./driver.ts";
import {
  type CreateProfileInput,
  createProfile,
  deleteProfile,
  listProfilesWithStats,
  type ProfileWithStats,
  type UpdateProfileInput,
  updateProfile,
} from "./repositories/profiles.ts";
import {
  DEFAULT_RESEARCH_SETTINGS,
  getActiveProfileId,
  getOnboardingCompleted,
  getResearchSettings,
  type ResearchSettings,
  resetResearchSettings,
  saveResearchSettings,
  setActiveProfileId,
  setOnboardingCompleted,
} from "./repositories/settings.ts";

export interface DatabaseContextValue {
  db: SqlDatabase | null;
  isReady: boolean;
  error: string | null;
  profiles: ProfileWithStats[];
  activeProfile: ProfileWithStats | null;
  researchSettings: ResearchSettings;
  onboardingCompleted: boolean;
  refreshData: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
  selectActiveProfile: (profileId: string | null) => Promise<void>;
  createAndSelectProfile: (input: CreateProfileInput) => Promise<Profile>;
  editProfile: (id: string, patch: UpdateProfileInput) => Promise<Profile | null>;
  removeProfile: (id: string) => Promise<void>;
  updateResearchSettings: (settings: ResearchSettings) => Promise<void>;
  restoreDefaultResearchSettings: () => Promise<void>;
}

const DatabaseContext = createContext<DatabaseContextValue | null>(null);

export function DatabaseProvider({ children }: PropsWithChildren) {
  const [db, setDb] = useState<SqlDatabase | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<ProfileWithStats[]>([]);
  const [activeProfileId, setActiveProfileIdState] = useState<string | null>(null);
  const [researchSettings, setResearchSettings] = useState<ResearchSettings>(
    DEFAULT_RESEARCH_SETTINGS,
  );
  const [onboardingCompleted, setOnboardingCompletedState] = useState(false);

  const loadSnapshot = useCallback(async (database: SqlDatabase) => {
    const [loadedProfiles, storedActiveId, loadedSettings, storedOnboarding] = await Promise.all([
      listProfilesWithStats(database),
      getActiveProfileId(database),
      getResearchSettings(database),
      getOnboardingCompleted(database),
    ]);

    let resolvedActiveId = storedActiveId;
    if (resolvedActiveId && !loadedProfiles.some((p) => p.id === resolvedActiveId)) {
      resolvedActiveId = loadedProfiles[0]?.id ?? null;
      await setActiveProfileId(database, resolvedActiveId);
    } else if (!resolvedActiveId && loadedProfiles.length > 0) {
      resolvedActiveId = loadedProfiles[0].id;
      await setActiveProfileId(database, resolvedActiveId);
    }

    const resolvedOnboarding = storedOnboarding || loadedProfiles.length > 0;

    setProfiles(loadedProfiles);
    setActiveProfileIdState(resolvedActiveId);
    setResearchSettings(loadedSettings);
    setOnboardingCompletedState(resolvedOnboarding);
  }, []);

  useEffect(() => {
    let mounted = true;
    getDatabase()
      .then(async (database) => {
        if (!mounted) return;
        await loadSnapshot(database);
        if (!mounted) return;
        setDb(database);
        setError(null);
        setIsReady(true);
      })
      .catch((err) => {
        if (!mounted) return;
        const message =
          err instanceof Error ? err.message : "No se pudo inicializar la base de datos local.";
        console.error("[BlinkKids DB] Init error:", err);
        setError(message);
        setIsReady(true);
      });

    return () => {
      mounted = false;
    };
  }, [loadSnapshot]);

  const requireDb = useCallback(async (): Promise<SqlDatabase> => {
    if (db) return db;
    const opened = await getDatabase();
    setDb(opened);
    return opened;
  }, [db]);

  const refreshData = useCallback(async () => {
    const database = await requireDb();
    await loadSnapshot(database);
  }, [loadSnapshot, requireDb]);

  const completeOnboarding = useCallback(async () => {
    const database = await requireDb();
    await setOnboardingCompleted(database, true);
    setOnboardingCompletedState(true);
  }, [requireDb]);

  const selectActiveProfile = useCallback(
    async (profileId: string | null) => {
      const database = await requireDb();
      await setActiveProfileId(database, profileId);
      setActiveProfileIdState(profileId);
    },
    [requireDb],
  );

  const createAndSelectProfile = useCallback(
    async (input: CreateProfileInput): Promise<Profile> => {
      const database = await requireDb();
      const created = await createProfile(database, input);
      await setActiveProfileId(database, created.id);
      await loadSnapshot(database);
      return created;
    },
    [loadSnapshot, requireDb],
  );

  const editProfile = useCallback(
    async (id: string, patch: UpdateProfileInput): Promise<Profile | null> => {
      const database = await requireDb();
      const updated = await updateProfile(database, id, patch);
      await loadSnapshot(database);
      return updated;
    },
    [loadSnapshot, requireDb],
  );

  const removeProfile = useCallback(
    async (id: string) => {
      const database = await requireDb();
      await deleteProfile(database, id);
      await loadSnapshot(database);
    },
    [loadSnapshot, requireDb],
  );

  const updateResearchSettings = useCallback(
    async (settings: ResearchSettings) => {
      const database = await requireDb();
      const saved = await saveResearchSettings(database, settings);
      setResearchSettings(saved);
    },
    [requireDb],
  );

  const restoreDefaultResearchSettings = useCallback(async () => {
    const database = await requireDb();
    const defaults = await resetResearchSettings(database);
    setResearchSettings(defaults);
  }, [requireDb]);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? null,
    [profiles, activeProfileId],
  );

  const value = useMemo<DatabaseContextValue>(
    () => ({
      db,
      isReady,
      error,
      profiles,
      activeProfile,
      researchSettings,
      onboardingCompleted,
      refreshData,
      completeOnboarding,
      selectActiveProfile,
      createAndSelectProfile,
      editProfile,
      removeProfile,
      updateResearchSettings,
      restoreDefaultResearchSettings,
    }),
    [
      db,
      isReady,
      error,
      profiles,
      activeProfile,
      researchSettings,
      onboardingCompleted,
      refreshData,
      completeOnboarding,
      selectActiveProfile,
      createAndSelectProfile,
      editProfile,
      removeProfile,
      updateResearchSettings,
      restoreDefaultResearchSettings,
    ],
  );

  return <DatabaseContext.Provider value={value}>{children}</DatabaseContext.Provider>;
}

export function useDatabase(): DatabaseContextValue {
  const ctx = useContext(DatabaseContext);
  if (!ctx) {
    throw new Error("useDatabase debe usarse dentro de <DatabaseProvider>.");
  }
  return ctx;
}
