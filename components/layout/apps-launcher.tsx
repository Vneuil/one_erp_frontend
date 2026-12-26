"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlignJustify,
  Grid3x3,
  LayoutGrid,
  List,
  Palette,
  Search,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { MENU_ICONS } from "@/config/menu-icons";
import { GlobalModal } from "@/components/shared/global-modal";
import { useNavigationAccess } from "@/providers/navigation-access";
import { MenuPicTooltip } from "@/components/layout/menu-pic-tooltip";
import { translatedNavTitle } from "@/lib/i18n/navigation";
import { useTranslation } from "@/lib/i18n/translations";
import { useThemeStore } from "@/stores/theme-store";
import { useApprovalStore } from "@/stores/approval-store";
import type { LauncherViewMode } from "@/lib/theme/theme-presets";

interface FlatAppEntry {
  key: string;
  title: string;
  parentTitle?: string;
  group: string;
  groupIndex: number;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const TILE_PALETTES = [
  "from-emerald-500 to-teal-600",
  "from-sky-500 to-blue-600",
  "from-indigo-500 to-violet-600",
  "from-amber-500 to-orange-600",
  "from-rose-500 to-pink-600",
  "from-cyan-500 to-sky-600",
  "from-purple-500 to-fuchsia-600",
  "from-slate-600 to-slate-800",
];

const VIEW_MODES: { id: LauncherViewMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "tiles", label: "Tiles", icon: LayoutGrid },
  { id: "icons", label: "Icons", icon: Grid3x3 },
  { id: "list", label: "List", icon: List },
  { id: "compact", label: "Details", icon: AlignJustify },
];

export function AppsMenuGrid({
  onNavigate,
  maxItems,
  compactHeader = false,
}: {
  onNavigate?: () => void;
  maxItems?: number;
  compactHeader?: boolean;
}) {
  const { navigation, getRoutePics, menuPicsLoaded } = useNavigationAccess();
  const { t, isIndonesian } = useTranslation();
  const viewMode = useThemeStore((s) => s.preferences.launcherViewMode);
  const updatePreferences = useThemeStore((s) => s.updatePreferences);
  const pendingApprovalCount = useApprovalStore((s) => s.pendingCount);

  const [query, setQuery] = React.useState("");
  const [selectedGroup, setSelectedGroup] = React.useState<string>("all");

  const entries = React.useMemo<FlatAppEntry[]>(() => {
    const out: FlatAppEntry[] = [];
    navigation.forEach((group, gIdx) => {
      const groupName = translatedNavTitle(group.group, t, isIndonesian);
      group.items.forEach((item) => {
        const itemTitle = translatedNavTitle(item.title, t, isIndonesian);
        if (item.href) {
          out.push({
            key: `${group.group}-${item.title}-${item.href}`,
            title: itemTitle,
            group: groupName,
            groupIndex: gIdx,
            href: item.href,
            icon: item.icon,
            badge:
              item.href === "/approvals" && pendingApprovalCount > 0
                ? pendingApprovalCount > 99
                  ? "99+"
                  : String(pendingApprovalCount)
                : item.badge,
          });
        }
        if (item.items && item.items.length > 0) {
          item.items.forEach((sub) => {
            out.push({
              key: `${group.group}-${item.title}-${sub.href}`,
              title: translatedNavTitle(sub.title, t, isIndonesian),
              parentTitle: itemTitle,
              group: groupName,
              groupIndex: gIdx,
              href: sub.href,
              icon: MENU_ICONS[sub.href] ?? item.icon,
              badge: sub.badge,
            });
          });
        }
      });
    });
    return out;
  }, [navigation, t, isIndonesian, pendingApprovalCount]);

  const groups = React.useMemo(
    () => Array.from(new Set(entries.map((e) => e.group))),
    [entries]
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = entries.filter((e) => {
      if (selectedGroup !== "all" && e.group !== selectedGroup) return false;
      if (!q) return true;
      return `${e.title} ${e.parentTitle || ""} ${e.group} ${e.href}`.toLowerCase().includes(q);
    });
    return maxItems && !q && selectedGroup === "all" ? list.slice(0, maxItems) : list;
  }, [entries, query, selectedGroup, maxItems]);

  return (
    <div className="space-y-4">
      {/* Toolbar: Search + View Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isIndonesian ? "Cari modul atau menu..." : "Search modules or menus..."}
            className="w-full h-9 pl-8 pr-8 rounded-lg border border-border bg-white text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              aria-label="Clear"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-1 self-start sm:self-auto">
          {VIEW_MODES.map((m) => {
            const Icon = m.icon;
            const active = viewMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => void updatePreferences({ launcherViewMode: m.id })}
                aria-pressed={active}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer",
                  active
                    ? "bg-brand-primary text-white shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {!compactHeader && <span className="hidden sm:inline">{m.label}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedGroup("all")}
          className={cn(
            "shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer border",
            selectedGroup === "all"
              ? "bg-brand-primary text-white border-brand-primary"
              : "bg-white text-muted-foreground border-border hover:text-foreground"
          )}
        >
          {isIndonesian ? "Semua" : "All"} ({entries.length})
        </button>
        {groups.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setSelectedGroup(g)}
            className={cn(
              "shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer border",
              selectedGroup === g
                ? "bg-brand-primary text-white border-brand-primary"
                : "bg-white text-muted-foreground border-border hover:text-foreground"
            )}
          >
            {g}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="py-10 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
          {isIndonesian ? "Tidak ada menu yang cocok." : "No matching menus found."}
        </div>
      ) : viewMode === "tiles" ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {filtered.map((item) => {
            const Icon = item.icon;
            const gradient = TILE_PALETTES[item.groupIndex % TILE_PALETTES.length];
            return (
              <MenuPicTooltip
                key={item.key}
                title={item.title}
                pics={getRoutePics(item.href)}
                loaded={menuPicsLoaded}
                side="top"
              >
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "group relative flex flex-col justify-between rounded-xl bg-gradient-to-br p-4 text-white shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5 min-h-[104px]",
                    gradient
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="rounded-lg bg-white/20 p-2 backdrop-blur-xs">
                      <Icon className="h-5 w-5 text-white" />
                    </div>
                    {item.badge && (
                      <span className="rounded bg-white/25 px-1.5 py-0.5 text-[10px] font-bold">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 min-w-0">
                    <div className="text-sm font-bold leading-tight line-clamp-1">{item.title}</div>
                    <div className="text-[11px] text-white/80 truncate mt-0.5">
                      {item.parentTitle ? `${item.group} · ${item.parentTitle}` : item.group}
                    </div>
                  </div>
                </Link>
              </MenuPicTooltip>
            );
          })}
        </div>
      ) : viewMode === "icons" ? (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
          {filtered.map((item) => {
            const Icon = item.icon;
            const gradient = TILE_PALETTES[item.groupIndex % TILE_PALETTES.length];
            return (
              <MenuPicTooltip
                key={item.key}
                title={item.title}
                pics={getRoutePics(item.href)}
                loaded={menuPicsLoaded}
                side="top"
              >
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  className="group flex flex-col items-center gap-2 rounded-xl border border-transparent p-3 text-center transition-all hover:border-border hover:bg-muted/60"
                >
                  <div
                    className={cn(
                      "flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-sm transition-transform group-hover:scale-105",
                      gradient
                    )}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="text-[11px] font-semibold leading-tight text-foreground line-clamp-2">
                    {item.title}
                  </span>
                </Link>
              </MenuPicTooltip>
            );
          })}
        </div>
      ) : viewMode === "list" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {filtered.map((item) => {
            const Icon = item.icon;
            return (
              <MenuPicTooltip
                key={item.key}
                title={item.title}
                pics={getRoutePics(item.href)}
                loaded={menuPicsLoaded}
                side="top"
              >
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  className="flex items-center gap-3 rounded-xl border border-border bg-white p-3 transition-all hover:border-brand-primary/50 hover:bg-brand-tint/40"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-tint text-brand-primary">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="truncate text-xs font-bold text-foreground">{item.title}</span>
                      {item.badge && (
                        <span className="shrink-0 min-w-[18px] h-[18px] px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[11px] text-muted-foreground">
                      {item.parentTitle ? `${item.group} › ${item.parentTitle}` : item.group}
                    </div>
                  </div>
                </Link>
              </MenuPicTooltip>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-white">
          <table className="w-full text-xs">
            <thead className="bg-muted/60 border-b border-border text-left text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-semibold">{isIndonesian ? "Modul / Menu" : "Module / Menu"}</th>
                <th className="px-3 py-2 font-semibold">{isIndonesian ? "Kategori" : "Category"}</th>
                <th className="px-3 py-2 font-semibold hidden sm:table-cell">{isIndonesian ? "Rute" : "Route"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {filtered.map((item) => {
                const Icon = item.icon;
                return (
                  <tr key={item.key} className="hover:bg-brand-tint/40 transition-colors">
                    <td className="px-3 py-2">
                      <MenuPicTooltip
                        title={item.title}
                        pics={getRoutePics(item.href)}
                        loaded={menuPicsLoaded}
                        side="top"
                      >
                        <Link
                          href={item.href}
                          onClick={onNavigate}
                          className="flex items-center gap-2 font-semibold text-foreground hover:text-brand-primary"
                        >
                          <Icon className="h-3.5 w-3.5 text-brand-primary shrink-0" />
                          <span>{item.title}</span>
                        </Link>
                      </MenuPicTooltip>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {item.parentTitle ? `${item.group} › ${item.parentTitle}` : item.group}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground hidden sm:table-cell">
                      {item.href}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AppsLauncherModal() {
  const open = useThemeStore((s) => s.launcherOpen);
  const setOpen = useThemeStore((s) => s.setLauncherOpen);
  const { isIndonesian } = useTranslation();

  return (
    <GlobalModal
      open={open}
      onOpenChange={setOpen}
      size="4xl"
      title={
        <span className="flex items-center gap-2">
          <LayoutGrid className="h-4 w-4 text-brand-primary" />
          {isIndonesian ? "Menu & Aplikasi ERP" : "ERP Apps & Menu Launcher"}
        </span>
      }
      description={
        isIndonesian
          ? "Pilih gaya tampilan seperti Windows (Tiles, Icons, List, atau Details). Tersimpan otomatis per akun."
          : "Choose a Windows-style view mode (Tiles, Icons, List, or Details). Saved automatically per account."
      }
    >
      <AppsMenuGrid onNavigate={() => setOpen(false)} />
    </GlobalModal>
  );
}

export function DashboardAppsHub() {
  const show = useThemeStore((s) => s.preferences.showDashboardHub);
  const setPersonalizerOpen = useThemeStore((s) => s.setPersonalizerOpen);
  const { isIndonesian } = useTranslation();

  if (!show) return null;

  return (
    <section className="erp-card p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2">
            <LayoutGrid className="h-4 w-4 text-brand-primary" />
            {isIndonesian ? "Akses Modul & Aplikasi" : "Apps & Modules Hub"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isIndonesian
              ? "Atur tampilan menjadi Tiles, Icons, List, atau Details sesuai preferensi akun Anda."
              : "Switch between Tiles, Icons, List, or Details according to your account preferences."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPersonalizerOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-brand-tint hover:text-brand-primary transition-colors cursor-pointer"
        >
          <Palette className="h-3.5 w-3.5" />
          {isIndonesian ? "Personalisasi Tema" : "Personalize Theme"}
        </button>
      </div>
      <AppsMenuGrid maxItems={12} compactHeader />
    </section>
  );
}
