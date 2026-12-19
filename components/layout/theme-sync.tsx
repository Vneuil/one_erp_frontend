"use client";

import * as React from "react";
import { useAppStore } from "@/stores/app-store";
import { useThemeStore } from "@/stores/theme-store";

export function ThemeSync() {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const userId = useAppStore((s) => s.currentUser.id);
  const userEmail = useAppStore((s) => s.currentUser.email);
  const userPrefs = useAppStore((s) => s.currentUser.themePreferences);
  const loadForAccount = useThemeStore((s) => s.loadForAccount);
  const syncFromServer = useThemeStore((s) => s.syncFromServer);
  const resetToGuestDefault = useThemeStore((s) => s.resetToGuestDefault);

  const syncedKeyRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (!isAuthenticated) {
      syncedKeyRef.current = null;
      resetToGuestDefault();
      return;
    }
    const accountKey = userId || userEmail || "default";
    if (syncedKeyRef.current === accountKey) return;
    syncedKeyRef.current = accountKey;

    loadForAccount(accountKey, userPrefs ?? null);
    void syncFromServer(accountKey);
  }, [isAuthenticated, userId, userEmail, userPrefs, loadForAccount, syncFromServer, resetToGuestDefault]);

  return null;
}
