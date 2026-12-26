"use client";

import { create } from "zustand";
import {
  DEFAULT_THEME_PREFERENCES,
  applyThemeToDocument,
  normalizeThemePreferences,
  type UserThemePreferences,
} from "@/lib/theme/theme-presets";
import { authApi } from "@/lib/api/auth";
import { useAppStore } from "@/stores/app-store";

const STORAGE_PREFIX = "one_erp_theme_prefs:";

function readStoredPrefs(accountKey: string): Partial<UserThemePreferences> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + accountKey);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<UserThemePreferences>;
  } catch {
    return null;
  }
}

function writeStoredPrefs(accountKey: string, prefs: UserThemePreferences) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_PREFIX + accountKey, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

interface ThemeState {
  preferences: UserThemePreferences;
  accountKey: string | null;
  saving: boolean;
  saveError: string | null;
  savedAt: number | null;
  personalizerOpen: boolean;
  launcherOpen: boolean;

  setPersonalizerOpen: (open: boolean) => void;
  setLauncherOpen: (open: boolean) => void;
  loadForAccount: (
    accountKey: string,
    initialPrefs?: Partial<UserThemePreferences> | null
  ) => void;
  syncFromServer: (accountKey: string) => Promise<void>;
  updatePreferences: (patch: Partial<UserThemePreferences>) => Promise<void>;
  resetPreferences: () => Promise<void>;
  resetToGuestDefault: () => void;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  preferences: { ...DEFAULT_THEME_PREFERENCES },
  accountKey: null,
  saving: false,
  saveError: null,
  savedAt: null,
  personalizerOpen: false,
  launcherOpen: false,

  setPersonalizerOpen: (open) => set({ personalizerOpen: open }),
  setLauncherOpen: (open) => set({ launcherOpen: open }),

  loadForAccount: (accountKey, initialPrefs) => {
    const stored = readStoredPrefs(accountKey);
    const merged = normalizeThemePreferences(initialPrefs ?? stored);
    applyThemeToDocument(merged);
    if (accountKey) {
      writeStoredPrefs(accountKey, merged);
    }
    set({
      accountKey,
      preferences: merged,
      saveError: null,
    });
  },

  syncFromServer: async (accountKey) => {
    try {
      const res = await authApi.getMe();
      if (get().accountKey !== accountKey) return;
      const serverUser = res.data?.user;
      // Picks up a background photo set or removed on another device.
      const { currentUser, setUser } = useAppStore.getState();
      if (serverUser && currentUser) {
        setUser({ ...currentUser, backgroundKey: serverUser.backgroundKey ?? "" });
      }
      const serverPrefs = serverUser?.themePreferences;
      if (serverPrefs && typeof serverPrefs === "object") {
        const normalized = normalizeThemePreferences(serverPrefs);
        applyThemeToDocument(normalized);
        writeStoredPrefs(accountKey, normalized);
        set({ preferences: normalized });
        const appState = useAppStore.getState();
        if (appState.currentUser) {
          appState.setUser({
            ...appState.currentUser,
            themePreferences: normalized,
          });
        }
      }
    } catch {
      // Keep local cached preferences if offline or /auth/me fails.
    }
  },

  updatePreferences: async (patch) => {
    const { preferences, accountKey } = get();
    const next = normalizeThemePreferences({ ...preferences, ...patch });

    applyThemeToDocument(next);
    if (accountKey) {
      writeStoredPrefs(accountKey, next);
    }
    const appState = useAppStore.getState();
    if (appState.isAuthenticated && appState.currentUser) {
      appState.setUser({
        ...appState.currentUser,
        themePreferences: next,
      });
    }

    set({ preferences: next, saving: true, saveError: null });

    if (!appState.isAuthenticated) {
      set({ saving: false });
      return;
    }

    try {
      const res = await authApi.updateThemePreferences(next);
      if (res.data) {
        const synced = normalizeThemePreferences(res.data);
        applyThemeToDocument(synced);
        if (accountKey) writeStoredPrefs(accountKey, synced);
        set({ preferences: synced, saving: false, savedAt: Date.now() });
      } else {
        set({ saving: false, savedAt: Date.now() });
      }
    } catch {
      set({
        saving: false,
        saveError: "Tersimpan lokal, gagal sinkron ke server.",
      });
    }
  },

  resetPreferences: async () => {
    await get().updatePreferences({ ...DEFAULT_THEME_PREFERENCES });
  },

  resetToGuestDefault: () => {
    applyThemeToDocument(DEFAULT_THEME_PREFERENCES);
    set({
      preferences: { ...DEFAULT_THEME_PREFERENCES },
      accountKey: null,
      saving: false,
      saveError: null,
      savedAt: null,
      personalizerOpen: false,
      launcherOpen: false,
    });
  },
}));
