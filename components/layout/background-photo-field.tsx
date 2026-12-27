"use client";

import * as React from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { authApi } from "@/lib/api/auth";
import { useAppStore } from "@/stores/app-store";
import { useThemeStore } from "@/stores/theme-store";
import { useTranslation } from "@/lib/i18n/translations";
import { resizeImageToJpeg } from "@/lib/utils/resize-image";
import type { BackgroundDimMode } from "@/lib/theme/theme-presets";
import { useConfirmDelete } from "@/components/shared/global-modal";

const DIM_MODES: { id: BackgroundDimMode; label: string; labelEn: string }[] = [
  { id: "soft", label: "Samar", labelEn: "Faint" },
  { id: "medium", label: "Sedang", labelEn: "Medium" },
  { id: "clear", label: "Jelas", labelEn: "Clear" },
];

export function BackgroundPhotoField() {
  const confirmDelete = useConfirmDelete();
  const hasPhoto = useAppStore((s) => Boolean(s.currentUser.backgroundKey));
  const dim = useThemeStore((s) => s.preferences.backgroundDim);
  const updatePreferences = useThemeStore((s) => s.updatePreferences);
  const { isIndonesian } = useTranslation();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const saveKey = (backgroundKey: string) => {
    // Read the latest user: it may have changed while the request was running.
    const { currentUser, setUser } = useAppStore.getState();
    setUser({ ...currentUser, backgroundKey });
  };

  const run = async (action: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isIndonesian
            ? "Gagal menyimpan foto latar."
            : "Failed to save the background photo."
      );
    } finally {
      setBusy(false);
    }
  };

  const upload = (file: File) =>
    run(async () => {
      let resized: File;
      try {
        resized = await resizeImageToJpeg(file);
      } catch {
        throw new Error(
          isIndonesian
            ? "Foto tidak bisa dibaca. Gunakan file JPG atau PNG."
            : "That photo could not be read. Use a JPG or PNG file."
        );
      }
      const res = await authApi.uploadMyBackground(resized);
      saveKey(res.data?.backgroundKey ?? "");
    });

  const remove = () =>
    run(async () => {
      await authApi.deleteMyBackground();
      saveKey("");
    });

  return (
    <div className="space-y-2">
      <div className="font-bold text-foreground">
        {isIndonesian ? "Foto Latar Pribadi" : "Personal Background Photo"}
      </div>
      <div className="rounded-xl border border-border bg-muted/30 p-3.5 space-y-3">
        <div className="text-[11px] text-muted-foreground">
          {isIndonesian
            ? "Pasang foto keluarga atau foto favorit sebagai latar aplikasi. Hanya terlihat di akun Anda."
            : "Use a family or favourite photo as the app background. Only your account sees it."}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-primary px-3 text-xs font-semibold text-white cursor-pointer",
              busy && "opacity-60 pointer-events-none"
            )}
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ImagePlus className="h-3.5 w-3.5" />
            )}
            {hasPhoto
              ? isIndonesian
                ? "Ganti Foto"
                : "Change Photo"
              : isIndonesian
                ? "Pilih Foto"
                : "Choose Photo"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void upload(file);
              }}
            />
          </label>
          {hasPhoto && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs text-red-600 hover:text-red-700"
              disabled={busy}
              onClick={async () => { if (await confirmDelete("foto latar")) void remove(); }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {isIndonesian ? "Hapus Foto" : "Remove Photo"}
            </Button>
          )}
        </div>

        {hasPhoto && (
          <div className="space-y-1.5">
            <div className="font-semibold text-foreground">
              {isIndonesian ? "Kejelasan Foto" : "Photo Visibility"}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {DIM_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => void updatePreferences({ backgroundDim: m.id })}
                  className={cn(
                    "rounded-lg border py-2 text-xs font-semibold transition-all cursor-pointer",
                    dim === m.id
                      ? "border-brand-primary bg-brand-primary text-white shadow-xs"
                      : "border-border bg-white text-foreground hover:bg-muted/60"
                  )}
                >
                  {isIndonesian ? m.label : m.labelEn}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && <div className="text-[11px] font-medium text-red-600">{error}</div>}
      </div>
    </div>
  );
}
