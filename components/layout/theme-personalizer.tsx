"use client";

import * as React from "react";
import {
  AlignJustify,
  Check,
  Grid3x3,
  LayoutGrid,
  List,
  Loader2,
  Moon,
  Palette,
  RotateCcw,
  Sun,
  Sunset,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { GlobalModal } from "@/components/shared/global-modal";
import { BackgroundPhotoField } from "@/components/layout/background-photo-field";
import { useThemeStore } from "@/stores/theme-store";
import { useAppStore } from "@/stores/app-store";
import { useTranslation } from "@/lib/i18n/translations";
import {
  COLOR_PRESETS,
  type AppearanceMode,
  type DensityMode,
  type LauncherViewMode,
  type NavViewMode,
  type RadiusMode,
  type SidebarStyleMode,
} from "@/lib/theme/theme-presets";

const NAV_MODES: { id: NavViewMode; label: string; desc: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "list", label: "List", desc: "Daftar standar", icon: List },
  { id: "tiles", label: "Tiles", desc: "Kotak 2 kolom", icon: LayoutGrid },
  { id: "icons", label: "Icons", desc: "Ikon 3 kolom", icon: Grid3x3 },
  { id: "compact", label: "Compact", desc: "Rapat & ringkas", icon: AlignJustify },
];

const LAUNCHER_MODES: { id: LauncherViewMode; label: string; desc: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "tiles", label: "Tiles", desc: "Gaya Metro", icon: LayoutGrid },
  { id: "icons", label: "Icons", desc: "Ikon besar", icon: Grid3x3 },
  { id: "list", label: "List", desc: "Kartu daftar", icon: List },
  { id: "compact", label: "Details", desc: "Tabel ringkas", icon: AlignJustify },
];

const APPEARANCE_MODES: { id: AppearanceMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "light", label: "Terang", icon: Sun },
  { id: "soft", label: "Lembut", icon: Sunset },
  { id: "dark", label: "Gelap", icon: Moon },
];

const SIDEBAR_STYLES: { id: SidebarStyleMode; label: string }[] = [
  { id: "light", label: "Putih" },
  { id: "tinted", label: "Bernuansa" },
  { id: "dark", label: "Gelap" },
];

const DENSITY_MODES: { id: DensityMode; label: string }[] = [
  { id: "compact", label: "Padat" },
  { id: "comfortable", label: "Nyaman" },
  { id: "spacious", label: "Lega" },
];

const RADIUS_MODES: { id: RadiusMode; label: string }[] = [
  { id: "sharp", label: "Tegas" },
  { id: "default", label: "Standar" },
  { id: "rounded", label: "Bulat" },
];

export function ThemePersonalizerPanel() {
  const preferences = useThemeStore((s) => s.preferences);
  const saving = useThemeStore((s) => s.saving);
  const saveError = useThemeStore((s) => s.saveError);
  const savedAt = useThemeStore((s) => s.savedAt);
  const updatePreferences = useThemeStore((s) => s.updatePreferences);
  const resetPreferences = useThemeStore((s) => s.resetPreferences);
  const currentUser = useAppStore((s) => s.currentUser);
  const { isIndonesian } = useTranslation();

  return (
    <div className="space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5">
        <div className="min-w-0">
          <div className="font-semibold text-foreground truncate">
            {isIndonesian ? "Preferensi untuk akun:" : "Preferences for account:"}{" "}
            <span className="text-brand-primary">{currentUser.email}</span>
          </div>
          <div className="text-[11px] text-muted-foreground">
            {saving
              ? isIndonesian
                ? "Menyimpan ke server..."
                : "Saving to server..."
              : saveError
                ? saveError
                : savedAt
                  ? isIndonesian
                    ? "Tersimpan otomatis di akun Anda."
                    : "Saved automatically to your account."
                  : isIndonesian
                    ? "Setiap perubahan langsung diterapkan dan disimpan per akun."
                    : "Changes apply immediately and are saved per account."}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-primary" />}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void resetPreferences()}
            className="h-8 gap-1.5 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {isIndonesian ? "Reset Default" : "Reset Default"}
          </Button>
        </div>
      </div>

      {/* Sidebar View Mode */}
      <div className="space-y-2">
        <div className="font-bold text-foreground">
          {isIndonesian ? "Mode Tampilan Menu Sidebar" : "Sidebar Navigation View Mode"}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {NAV_MODES.map((m) => {
            const Icon = m.icon;
            const active = preferences.navViewMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => void updatePreferences({ navViewMode: m.id })}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-xl border p-3 text-center transition-all cursor-pointer",
                  active
                    ? "border-brand-primary bg-brand-tint text-brand-primary ring-2 ring-brand-primary/20"
                    : "border-border bg-white text-foreground hover:border-brand-primary/40"
                )}
              >
                <Icon className="h-5 w-5" />
                <span className="font-bold">{m.label}</span>
                <span className="text-[10px] text-muted-foreground">{m.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Launcher / Hub View Mode */}
      <div className="space-y-2">
        <div className="font-bold text-foreground">
          {isIndonesian ? "Mode Tampilan Launcher & Hub Modul" : "Launcher & Module Hub View Mode"}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {LAUNCHER_MODES.map((m) => {
            const Icon = m.icon;
            const active = preferences.launcherViewMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => void updatePreferences({ launcherViewMode: m.id })}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-xl border p-3 text-center transition-all cursor-pointer",
                  active
                    ? "border-brand-primary bg-brand-tint text-brand-primary ring-2 ring-brand-primary/20"
                    : "border-border bg-white text-foreground hover:border-brand-primary/40"
                )}
              >
                <Icon className="h-5 w-5" />
                <span className="font-bold">{m.label}</span>
                <span className="text-[10px] text-muted-foreground">{m.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Accent Color Presets */}
      <div className="space-y-2">
        <div className="font-bold text-foreground">
          {isIndonesian ? "Warna Aksen / Tema" : "Accent Color Theme"}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {COLOR_PRESETS.map((preset) => {
            const active = preferences.colorPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => void updatePreferences({ colorPreset: preset.id })}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer",
                  active
                    ? "border-brand-primary bg-brand-tint ring-2 ring-brand-primary/20"
                    : "border-border bg-white hover:border-brand-primary/40"
                )}
              >
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white shadow-xs"
                  style={{ backgroundColor: preset.swatch }}
                >
                  {active && <Check className="h-3.5 w-3.5" />}
                </span>
                <span className="font-semibold text-foreground truncate">{preset.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Appearance & Sidebar Style */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className="font-bold text-foreground">
            {isIndonesian ? "Latar Belakang" : "Appearance"}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {APPEARANCE_MODES.map((m) => {
              const Icon = m.icon;
              const active = preferences.appearance === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => void updatePreferences({ appearance: m.id })}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold transition-all cursor-pointer",
                    active
                      ? "border-brand-primary bg-brand-primary text-white shadow-xs"
                      : "border-border bg-white text-foreground hover:bg-muted/60"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="font-bold text-foreground">
            {isIndonesian ? "Gaya Sidebar" : "Sidebar Style"}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {SIDEBAR_STYLES.map((m) => {
              const active = preferences.sidebarStyle === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => void updatePreferences({ sidebarStyle: m.id })}
                  className={cn(
                    "rounded-lg border py-2 text-xs font-semibold transition-all cursor-pointer",
                    active
                      ? "border-brand-primary bg-brand-primary text-white shadow-xs"
                      : "border-border bg-white text-foreground hover:bg-muted/60"
                  )}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <BackgroundPhotoField />

      {/* Density & Corner Radius */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className="font-bold text-foreground">
            {isIndonesian ? "Kepadatan Tata Letak" : "Layout Density"}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {DENSITY_MODES.map((m) => {
              const active = preferences.density === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => void updatePreferences({ density: m.id })}
                  className={cn(
                    "rounded-lg border py-2 text-xs font-semibold transition-all cursor-pointer",
                    active
                      ? "border-brand-primary bg-brand-primary text-white shadow-xs"
                      : "border-border bg-white text-foreground hover:bg-muted/60"
                  )}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="font-bold text-foreground">
            {isIndonesian ? "Sudut Kartu & Tombol" : "Corner Style"}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {RADIUS_MODES.map((m) => {
              const active = preferences.radius === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => void updatePreferences({ radius: m.id })}
                  className={cn(
                    "rounded-lg border py-2 text-xs font-semibold transition-all cursor-pointer",
                    active
                      ? "border-brand-primary bg-brand-primary text-white shadow-xs"
                      : "border-border bg-white text-foreground hover:bg-muted/60"
                  )}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Dashboard Hub Toggle */}
      <label className="flex items-start gap-3 rounded-xl border border-border bg-muted/30 p-3.5 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={preferences.showDashboardHub}
          onChange={(e) => void updatePreferences({ showDashboardHub: e.target.checked })}
          className="mt-0.5 h-4 w-4 rounded border-border"
        />
        <div className="space-y-0.5">
          <div className="font-semibold text-foreground">
            {isIndonesian
              ? "Tampilkan Hub Modul (Tiles / Icons / List) di Dashboard"
              : "Show Modules Hub (Tiles / Icons / List) on Dashboard"}
          </div>
          <div className="text-[11px] text-muted-foreground">
            {isIndonesian
              ? "Memudahkan akses cepat ke seluruh menu ERP langsung dari halaman Dashboard."
              : "Quick access to ERP modules directly from the Dashboard."}
          </div>
        </div>
      </label>
    </div>
  );
}

export function ThemePersonalizerModal() {
  const open = useThemeStore((s) => s.personalizerOpen);
  const setOpen = useThemeStore((s) => s.setPersonalizerOpen);
  const { isIndonesian } = useTranslation();

  return (
    <GlobalModal
      open={open}
      onOpenChange={setOpen}
      size="2xl"
      title={
        <span className="flex items-center gap-2">
          <Palette className="h-4 w-4 text-brand-primary" />
          {isIndonesian ? "Personalisasi Tema & Tampilan" : "Theme & View Personalization"}
        </span>
      }
      description={
        isIndonesian
          ? "Atur warna, latar, kepadatan, serta gaya tampilan menu (Tiles, Icons, List, Compact) khusus untuk akun Anda."
          : "Customize colors, background, density, and menu view modes (Tiles, Icons, List, Compact) for your account."
      }
    >
      <ThemePersonalizerPanel />
    </GlobalModal>
  );
}
