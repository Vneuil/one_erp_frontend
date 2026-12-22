"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  LayoutGrid,
  List,
  Grid3x3,
  AlignJustify,
  Search,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useNavigationAccess } from "@/providers/navigation-access";
import { MenuPicTooltip } from "@/components/layout/menu-pic-tooltip";
import { translatedNavTitle } from "@/lib/i18n/navigation";
import { useSidebarStore } from "@/stores/sidebar-store";
import { useAppStore } from "@/stores/app-store";
import { useThemeStore } from "@/stores/theme-store";
import { useApprovalStore } from "@/stores/approval-store";
import { useTranslation } from "@/lib/i18n/translations";
import type { NavViewMode } from "@/lib/theme/theme-presets";

const APPROVAL_POLL_MS = 60_000;

const NAV_VIEW_OPTIONS: { id: NavViewMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "list", label: "List", icon: List },
  { id: "tiles", label: "Tiles", icon: LayoutGrid },
  { id: "icons", label: "Icons", icon: Grid3x3 },
  { id: "compact", label: "Compact", icon: AlignJustify },
];

export function Sidebar() {
  const pathname = usePathname();
  const { navigation: navigationConfig, canView, getRoutePics, getMenuItemPics, menuPicsLoaded } = useNavigationAccess();
  const { isCollapsed, toggleCollapse, isMobileOpen, setMobileOpen, setCollapsed } = useSidebarStore();
  const { currentCompany, token } = useAppStore();
  const pendingApprovalCount = useApprovalStore((s) => s.pendingCount);
  const refreshPendingCount = useApprovalStore((s) => s.refreshPendingCount);
  const navViewMode = useThemeStore((s) => s.preferences.navViewMode);
  const updatePreferences = useThemeStore((s) => s.updatePreferences);
  const { t, isIndonesian } = useTranslation();

  const canSeeApprovals = canView("/approvals");

  React.useEffect(() => {
    if (!canSeeApprovals) return;
    void refreshPendingCount();
    const timer = setInterval(() => {
      void refreshPendingCount();
    }, APPROVAL_POLL_MS);
    const onFocus = () => {
      void refreshPendingCount();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [canSeeApprovals, pathname, token, refreshPendingCount]);

  const getPendingBadge = (href?: string) =>
    href === "/approvals" && pendingApprovalCount > 0
      ? pendingApprovalCount > 99
        ? "99+"
        : String(pendingApprovalCount)
      : null;

  // Keep mobile drawer expanded even if desktop sidebar was collapsed.
  const effectiveCollapsed = isCollapsed && !isMobileOpen;

  // Close mobile drawer on route change, lock body scroll, and support Escape key.
  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname, setMobileOpen]);

  React.useEffect(() => {
    if (!isMobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isMobileOpen, setMobileOpen]);

  const getTranslatedTitle = React.useCallback((title: string) => translatedNavTitle(title, t, isIndonesian), [t, isIndonesian]);

  // Keep track of manually toggled parent menus (user clicks)
  const [manualOpenGroups, setManualOpenGroups] = React.useState<Record<string, boolean>>({});

  // Compute which groups should be open:
  // - Always open the group whose child matches the current pathname
  // - Merge with manually toggled groups
  const openGroups = React.useMemo<Record<string, boolean>>(() => {
    const auto: Record<string, boolean> = {};
    for (const group of navigationConfig) {
      for (const item of group.items) {
        if (item.items?.some((sub) => pathname === sub.href || pathname.startsWith(sub.href + "/"))) {
          auto[item.title] = true;
        }
      }
    }
    return { ...auto, ...manualOpenGroups };
  }, [pathname, navigationConfig, manualOpenGroups]);

  const toggleGroup = (title: string) => {
    if (isCollapsed) {
      setCollapsed(false);
      setManualOpenGroups((prev) => ({ ...prev, [title]: true }));
      return;
    }
    setManualOpenGroups((prev) => ({
      ...prev,
      [title]: !openGroups[title],
    }));
  };

  // Menu filter (searches item + submenu titles, translated and raw)
  const [filterQuery, setFilterQuery] = React.useState("");
  const normalizedQuery = filterQuery.trim().toLowerCase();

  const matchesQuery = React.useCallback(
    (title: string) => {
      if (!normalizedQuery) return true;
      const translated = getTranslatedTitle(title).toLowerCase();
      return translated.includes(normalizedQuery) || title.toLowerCase().includes(normalizedQuery);
    },
    [normalizedQuery, getTranslatedTitle]
  );

  const filteredNavigationConfig = React.useMemo(() => {
    if (!normalizedQuery) return navigationConfig;

    return navigationConfig
      .map((navGroup) => {
        const items = navGroup.items
          .map((item) => {
            if (!item.items || item.items.length === 0) {
              return matchesQuery(item.title) ? item : null;
            }
            const subItems = item.items.filter((sub) => matchesQuery(sub.title));
            if (matchesQuery(item.title)) return item;
            if (subItems.length > 0) return { ...item, items: subItems };
            return null;
          })
          .filter((item): item is (typeof navGroup.items)[number] => item !== null);

        return { ...navGroup, items };
      })
      .filter((navGroup) => navGroup.items.length > 0);
  }, [normalizedQuery, matchesQuery, navigationConfig]);

  const filterExpandedGroups = React.useMemo<Record<string, boolean>>(() => {
    if (!normalizedQuery) return {};
    const expanded: Record<string, boolean> = {};
    for (const navGroup of filteredNavigationConfig) {
      for (const item of navGroup.items) {
        if (item.items && item.items.length > 0) expanded[item.title] = true;
      }
    }
    return expanded;
  }, [normalizedQuery, filteredNavigationConfig]);

  const effectiveOpenGroups = normalizedQuery
    ? { ...openGroups, ...filterExpandedGroups }
    : openGroups;

  const isGridMode = !effectiveCollapsed && (navViewMode === "tiles" || navViewMode === "icons");

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar container */}
      <aside
        data-erp-sidebar
        className={cn(
          "fixed top-0 left-0 z-50 h-dvh bg-white border-r border-border transition-all duration-300 flex flex-col shadow-xs",
          effectiveCollapsed ? "w-20" : "w-72 sm:w-64",
          isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Brand Header */}
        <div className={cn("min-h-14 sm:min-h-16 flex items-center border-b border-border transition-all", effectiveCollapsed ? "justify-center relative px-2" : "justify-between px-4")}>
          <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5 overflow-hidden" title="Manna ERP">
            <Image
              src="/logo.png"
              alt="Manna Logo"
              width={90}
              height={36}
              priority
              className={cn(
                "shrink-0 object-contain transition-all",
                effectiveCollapsed ? "h-8 w-8" : "h-8 w-auto max-w-[110px]"
              )}
            />
            {!effectiveCollapsed && (
              <div className="flex flex-col min-w-0">
                <span className="font-extrabold text-base tracking-tight text-foreground flex items-center gap-1">
                  manna <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-brand-tint text-brand-indigo font-bold border border-brand-indigo/20">ERP</span>
                </span>
                <span className="text-[10px] text-muted-foreground truncate max-w-[130px]">
                  {currentCompany.name}
                </span>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden flex items-center justify-center h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
            aria-label={isIndonesian ? "Tutup menu" : "Close navigation"}
          >
            <X className="h-5 w-5" />
          </button>

          <button
            onClick={toggleCollapse}
            className={cn(
              "hidden lg:flex p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-brand-tint transition-all cursor-pointer",
              effectiveCollapsed && "absolute -right-3 top-4 z-30 bg-white border border-border shadow-xs hover:shadow-sm"
            )}
            aria-label={isCollapsed ? (isIndonesian ? "Perluas menu" : "Expand sidebar") : (isIndonesian ? "Perkecil menu" : "Collapse sidebar")}
            title={isCollapsed ? (isIndonesian ? "Perluas menu" : "Expand sidebar") : (isIndonesian ? "Perkecil menu" : "Collapse sidebar")}
          >
            {isCollapsed ? <ChevronsRight className="h-4 w-4 text-brand-primary" /> : <ChevronsLeft className="h-4 w-4" />}
          </button>
        </div>

        {/* Menu filter + Windows-style View Switcher */}
        {!effectiveCollapsed && (
          <div className="px-3 pt-3 space-y-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder={t.common.search}
                className="w-full h-9 sm:h-8 pl-8 pr-7 rounded-lg border border-border bg-slate-50 text-xs font-medium text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand-primary/30 focus:border-brand-primary/50 transition-all"
              />
              {filterQuery && (
                <button
                  type="button"
                  onClick={() => setFilterQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  title="Clear"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label={isIndonesian ? "Mode tampilan menu" : "Menu view mode"}
              className="grid grid-cols-4 gap-1 rounded-lg border border-border/80 bg-muted/40 p-0.5"
            >
              {NAV_VIEW_OPTIONS.map((opt) => {
                const ViewIcon = opt.icon;
                const active = navViewMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => void updatePreferences({ navViewMode: opt.id })}
                    title={opt.label}
                    aria-label={opt.label}
                    aria-pressed={active}
                    className={cn(
                      "flex items-center justify-center gap-1 rounded-md py-1 text-[10px] font-semibold transition-all cursor-pointer",
                      active
                        ? "bg-brand-primary text-white shadow-xs"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/70"
                    )}
                  >
                    <ViewIcon className="h-3 w-3 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Navigation items */}
        <div
          className={cn(
            "flex-1 overflow-y-auto px-3 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]",
            navViewMode === "compact" && !effectiveCollapsed ? "space-y-3 py-3" : "space-y-5"
          )}
        >
          {normalizedQuery && filteredNavigationConfig.length === 0 && (
            <div className="px-3 py-6 text-center text-xs text-muted-foreground">
              {t.common.search === "Cari..." ? "Menu tidak ditemukan" : "No menu found"}
            </div>
          )}

          {filteredNavigationConfig.map((navGroup, gIdx) => (
            <div key={gIdx} className="space-y-1.5">
              {!effectiveCollapsed && (
                <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">
                  {getTranslatedTitle(navGroup.group)}
                </div>
              )}

              {isGridMode ? (
                <div
                  className={cn(
                    "grid gap-1.5",
                    navViewMode === "tiles" ? "grid-cols-2" : "grid-cols-3"
                  )}
                >
                  {navGroup.items.map((item) => {
                    const Icon = item.icon;
                    const hasChildren = Boolean(item.items && item.items.length > 0);
                    const isItemActive = item.href
                      ? pathname === item.href
                      : item.items?.some((sub) => pathname === sub.href || pathname.startsWith(sub.href + "/"));
                    const isOpen = effectiveOpenGroups[item.title];
                    const label = getTranslatedTitle(item.title);

                    if (!hasChildren && item.href) {
                      const pendingBadge = getPendingBadge(item.href);
                      return (
                        <MenuPicTooltip
                          key={item.title}
                          title={label}
                          pics={getRoutePics(item.href)}
                          loaded={menuPicsLoaded}
                          side="right"
                        >
                          <Link
                            href={item.href}
                            onClick={() => setMobileOpen(false)}
                            data-sidebar-tile={isItemActive ? "active" : "inactive"}
                            className={cn(
                              "relative flex flex-col items-center justify-center rounded-lg border transition-all text-center group",
                              navViewMode === "tiles" ? "p-2.5 gap-1.5 min-h-[70px]" : "p-2 gap-1 min-h-[62px]",
                              isItemActive
                                ? "bg-brand-primary text-white border-brand-primary shadow-xs"
                                : "bg-muted/35 text-foreground border-border/70 hover:bg-brand-tint hover:border-brand-primary/40"
                            )}
                          >
                            {pendingBadge && (
                              <span
                                aria-label={`${pendingApprovalCount} approval menunggu`}
                                className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[9.5px] font-bold flex items-center justify-center shadow-xs"
                              >
                                {pendingBadge}
                              </span>
                            )}
                            <Icon
                              className={cn(
                                "shrink-0 transition-transform group-hover:scale-105",
                                navViewMode === "tiles" ? "h-5 w-5" : "h-4.5 w-4.5",
                                isItemActive ? "text-white" : "text-brand-primary"
                              )}
                            />
                            <span
                              className={cn(
                                "leading-tight font-semibold line-clamp-2",
                                navViewMode === "tiles" ? "text-[11px]" : "text-[9.5px]"
                              )}
                            >
                              {label}
                            </span>
                          </Link>
                        </MenuPicTooltip>
                      );
                    }

                    return (
                      <React.Fragment key={item.title}>
                        <MenuPicTooltip
                          title={label}
                          pics={getMenuItemPics(item.title, item.href)}
                          loaded={menuPicsLoaded}
                          side="right"
                        >
                          <button
                            type="button"
                            onClick={() => toggleGroup(item.title)}
                            aria-expanded={!!isOpen}
                            data-sidebar-tile={isItemActive || isOpen ? "active" : "inactive"}
                            className={cn(
                              "flex flex-col items-center justify-center rounded-lg border transition-all text-center group cursor-pointer relative",
                              navViewMode === "tiles" ? "p-2.5 gap-1.5 min-h-[70px]" : "p-2 gap-1 min-h-[62px]",
                              isOpen
                                ? "bg-brand-primary text-white border-brand-primary shadow-xs"
                                : isItemActive
                                  ? "bg-brand-tint text-brand-primary border-brand-primary/40"
                                  : "bg-muted/35 text-foreground border-border/70 hover:bg-brand-tint hover:border-brand-primary/40"
                            )}
                          >
                            <Icon
                              className={cn(
                                "shrink-0 transition-transform group-hover:scale-105",
                                navViewMode === "tiles" ? "h-5 w-5" : "h-4.5 w-4.5",
                                isOpen ? "text-white" : "text-brand-primary"
                              )}
                            />
                            <span
                              className={cn(
                                "leading-tight font-semibold line-clamp-2",
                                navViewMode === "tiles" ? "text-[11px]" : "text-[9.5px]"
                              )}
                            >
                              {label}
                            </span>
                            <ChevronDown
                              className={cn(
                                "h-2.5 w-2.5 absolute right-1 top-1 transition-transform opacity-70",
                                isOpen && "rotate-180 opacity-100"
                              )}
                            />
                          </button>
                        </MenuPicTooltip>

                        {isOpen && hasChildren && (
                          <div
                            className={cn(
                              "rounded-lg border border-border/70 bg-muted/25 p-1.5 space-y-1",
                              navViewMode === "tiles" ? "col-span-2" : "col-span-3"
                            )}
                          >
                            <div className="px-1.5 text-[10px] font-bold text-muted-foreground uppercase tracking-wide">
                              {label}
                            </div>
                            <div className={cn("grid gap-1", navViewMode === "tiles" ? "grid-cols-2" : "grid-cols-1")}>
                              {item.items?.map((sub) => {
                                const isSubActive =
                                  pathname === sub.href || pathname.startsWith(sub.href + "/");
                                const subLabel = getTranslatedTitle(sub.title);
                                return (
                                  <MenuPicTooltip
                                    key={sub.href}
                                    title={subLabel}
                                    pics={getRoutePics(sub.href)}
                                    loaded={menuPicsLoaded}
                                    side="right"
                                  >
                                    <Link
                                      href={sub.href}
                                      onClick={() => setMobileOpen(false)}
                                      className={cn(
                                        "flex items-center justify-between gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium transition-all",
                                        isSubActive
                                          ? "bg-brand-primary text-white font-semibold"
                                          : "bg-white/70 text-foreground hover:bg-brand-tint hover:text-brand-primary"
                                      )}
                                    >
                                      <span className="truncate">{subLabel}</span>
                                      {sub.badge && (
                                        <span className="px-1 rounded text-[9px] bg-black/15 font-bold shrink-0">
                                          {sub.badge}
                                        </span>
                                      )}
                                    </Link>
                                  </MenuPicTooltip>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-0.5">
                  {navGroup.items.map((item) => {
                    const Icon = item.icon;
                    const hasChildren = Boolean(item.items && item.items.length > 0);
                    const isItemActive = item.href
                      ? pathname === item.href
                      : item.items?.some((sub) => pathname === sub.href || pathname.startsWith(sub.href + "/"));
                    const isOpen = effectiveOpenGroups[item.title];
                    const isCompact = !effectiveCollapsed && navViewMode === "compact";

                    if (!hasChildren && item.href) {
                      const itemLabel = getTranslatedTitle(item.title);
                      const pendingBadge = getPendingBadge(item.href);
                      return (
                        <MenuPicTooltip
                          key={item.title}
                          title={itemLabel}
                          pics={getRoutePics(item.href)}
                          loaded={menuPicsLoaded}
                          side="right"
                        >
                          <Link
                            href={item.href}
                            onClick={() => setMobileOpen(false)}
                            className={cn(
                              "relative flex items-center gap-2.5 rounded-lg font-medium transition-all group",
                              isCompact ? "px-2.5 py-1.5 text-xs" : "px-3 py-2.5 sm:py-2 text-sm gap-3",
                              isItemActive
                                ? "bg-brand-tint text-brand-primary font-semibold shadow-xs"
                                : "text-muted-foreground hover:text-foreground hover:bg-muted/60",
                              effectiveCollapsed && "justify-center px-2"
                            )}
                          >
                            <Icon
                              className={cn(
                                "shrink-0 transition-colors",
                                isCompact ? "h-4 w-4" : "h-5 w-5",
                                isItemActive ? "text-brand-primary" : "text-muted-foreground group-hover:text-foreground"
                              )}
                            />
                            {!effectiveCollapsed && (
                              <span className="flex-1 truncate">{itemLabel}</span>
                            )}
                            {pendingBadge && !effectiveCollapsed && (
                              <span
                                aria-label={`${pendingApprovalCount} approval menunggu`}
                                className="shrink-0 min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center"
                              >
                                {pendingBadge}
                              </span>
                            )}
                            {pendingBadge && effectiveCollapsed && (
                              <span
                                aria-label={`${pendingApprovalCount} approval menunggu`}
                                className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white"
                              >
                                {pendingBadge}
                              </span>
                            )}
                          </Link>
                        </MenuPicTooltip>
                      );
                    }

                    const itemLabel = getTranslatedTitle(item.title);
                    return (
                      <div key={item.title} className="space-y-0.5">
                        <MenuPicTooltip
                          title={itemLabel}
                          pics={getMenuItemPics(item.title, item.href)}
                          loaded={menuPicsLoaded}
                          side="right"
                        >
                          <button
                            type="button"
                            onClick={() => toggleGroup(item.title)}
                            aria-expanded={!effectiveCollapsed && !!isOpen}
                            className={cn(
                              "w-full flex items-center rounded-lg font-medium transition-all group cursor-pointer text-left",
                              isCompact ? "px-2.5 py-1.5 text-xs gap-2.5" : "px-3 py-2.5 sm:py-2 text-sm gap-3",
                              isItemActive
                                ? "text-brand-indigo font-semibold"
                                : "text-muted-foreground hover:text-foreground hover:bg-muted/60",
                              effectiveCollapsed && "justify-center px-2"
                            )}
                          >
                            <Icon
                              className={cn(
                                "shrink-0 transition-colors",
                                isCompact ? "h-4 w-4" : "h-5 w-5",
                                isItemActive ? "text-brand-indigo" : "text-muted-foreground group-hover:text-foreground"
                              )}
                            />
                            {!effectiveCollapsed && (
                              <>
                                <span className="flex-1 truncate">{itemLabel}</span>
                                {isOpen ? (
                                  <ChevronDown className={cn("text-muted-foreground shrink-0", isCompact ? "h-3.5 w-3.5" : "h-4 w-4")} />
                                ) : (
                                  <ChevronRight className={cn("text-muted-foreground shrink-0", isCompact ? "h-3.5 w-3.5" : "h-4 w-4")} />
                                )}
                              </>
                            )}
                          </button>
                        </MenuPicTooltip>

                        {/* Submenu items */}
                        {!effectiveCollapsed && isOpen && hasChildren && (
                          <div className={cn("border-l border-border/80 space-y-0.5 py-0.5", isCompact ? "ml-3 pl-3" : "ml-4 pl-4")}>
                            {item.items?.map((sub) => {
                              const isSubActive =
                                pathname === sub.href || pathname.startsWith(sub.href + "/");
                              const subLabel = getTranslatedTitle(sub.title);
                              return (
                                <MenuPicTooltip
                                  key={sub.href}
                                  title={subLabel}
                                  pics={getRoutePics(sub.href)}
                                  loaded={menuPicsLoaded}
                                  side="right"
                                >
                                  <Link
                                    href={sub.href}
                                    onClick={() => setMobileOpen(false)}
                                    className={cn(
                                      "flex items-center justify-between rounded-md font-medium transition-all",
                                      isCompact ? "px-2 py-1 text-[11px]" : "px-2.5 py-2 sm:py-1.5 text-xs",
                                      isSubActive
                                        ? "bg-brand-tint text-brand-primary font-semibold"
                                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                                    )}
                                  >
                                    <span className="truncate">{subLabel}</span>
                                    {sub.badge && (
                                      <span className="px-1.5 py-0.2 rounded text-[10px] bg-brand-primary text-white font-bold">
                                        {sub.badge}
                                      </span>
                                    )}
                                  </Link>
                                </MenuPicTooltip>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </aside>
    </>
  );
}
