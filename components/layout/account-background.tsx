"use client";

import * as React from "react";
import { authApi } from "@/lib/api/auth";
import { useAppStore } from "@/stores/app-store";
import { useThemeStore } from "@/stores/theme-store";

// How much of the page colour is laid over the photo.
const VEIL_PERCENT = { soft: 85, medium: 65, clear: 35 } as const;

/** The signed-in user's own photo behind the dashboard. */
export function AccountBackground() {
  const userId = useAppStore((s) => s.currentUser.id);
  const backgroundKey = useAppStore((s) => s.currentUser.backgroundKey);
  const dim = useThemeStore((s) => s.preferences.backgroundDim);
  const [photo, setPhoto] = React.useState<{ owner: string; url: string } | null>(null);
  const owner = backgroundKey ? `${userId}:${backgroundKey}` : "";

  React.useEffect(() => {
    if (!owner) return;
    let cancelled = false;
    let url: string | null = null;
    void authApi.fetchMyBackgroundBlob().then((blob) => {
      if (cancelled || !blob) return;
      url = URL.createObjectURL(blob);
      setPhoto({ owner, url });
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
      setPhoto(null);
    };
  }, [owner]);

  // Never show a photo that belongs to another account or an older upload.
  if (!photo || photo.owner !== owner) return null;

  const veil = `color-mix(in srgb, var(--background) ${VEIL_PERCENT[dim]}%, transparent)`;
  return (
    <div
      aria-hidden
      data-account-background
      className="fixed inset-0 -z-10 bg-cover bg-center pointer-events-none print:hidden"
      style={{ backgroundImage: `linear-gradient(${veil}, ${veil}), url("${photo.url}")` }}
    />
  );
}
