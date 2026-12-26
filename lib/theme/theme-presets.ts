export type ColorPresetId =
  | "manna"
  | "ocean"
  | "indigo"
  | "violet"
  | "rose"
  | "amber"
  | "teal"
  | "slate";

export type AppearanceMode = "light" | "soft" | "dark";
export type SidebarStyleMode = "light" | "tinted" | "dark";
export type NavViewMode = "list" | "tiles" | "icons" | "compact";
export type LauncherViewMode = "tiles" | "icons" | "list" | "compact";
export type DensityMode = "comfortable" | "compact" | "spacious";
export type RadiusMode = "default" | "sharp" | "rounded";

export type BackgroundDimMode = "soft" | "medium" | "clear";

export interface UserThemePreferences {
  colorPreset: ColorPresetId;
  appearance: AppearanceMode;
  sidebarStyle: SidebarStyleMode;
  navViewMode: NavViewMode;
  launcherViewMode: LauncherViewMode;
  density: DensityMode;
  radius: RadiusMode;
  showDashboardHub: boolean;
  backgroundDim: BackgroundDimMode;
}

export const DEFAULT_THEME_PREFERENCES: UserThemePreferences = {
  colorPreset: "manna",
  appearance: "light",
  sidebarStyle: "light",
  navViewMode: "list",
  launcherViewMode: "tiles",
  density: "comfortable",
  radius: "default",
  showDashboardHub: true,
  backgroundDim: "medium",
};

export interface ColorPresetDefinition {
  id: ColorPresetId;
  label: string;
  swatch: string;
  primary: string;
  dark: string;
  purple: string;
  indigo: string;
  blue: string;
  lime: string;
  tint: string;
  border: string;
  input: string;
  muted: string;
  mutedForeground: string;
  softBg: string;
}

export const COLOR_PRESETS: ColorPresetDefinition[] = [
  {
    id: "manna",
    label: "Manna Green",
    swatch: "#50b747",
    primary: "#50b747",
    dark: "#163b15",
    purple: "#3ea435",
    indigo: "#22681c",
    blue: "#15803d",
    lime: "#b1d235",
    tint: "#f2f9ed",
    border: "#e1eedd",
    input: "#d4e7cf",
    muted: "#f5f9f3",
    mutedForeground: "#5c7059",
    softBg: "#f3f8f1",
  },
  {
    id: "ocean",
    label: "Windows Blue",
    swatch: "#0078d4",
    primary: "#0078d4",
    dark: "#0c3b5e",
    purple: "#106ebe",
    indigo: "#005a9e",
    blue: "#0284c7",
    lime: "#38bdf8",
    tint: "#eff6fc",
    border: "#dbeafe",
    input: "#bfdbfe",
    muted: "#f1f5f9",
    mutedForeground: "#475569",
    softBg: "#f0f6fc",
  },
  {
    id: "indigo",
    label: "Royal Indigo",
    swatch: "#4f46e5",
    primary: "#4f46e5",
    dark: "#1e1b4b",
    purple: "#6366f1",
    indigo: "#3730a3",
    blue: "#4338ca",
    lime: "#818cf8",
    tint: "#eef2ff",
    border: "#e0e7ff",
    input: "#c7d2fe",
    muted: "#f4f5ff",
    mutedForeground: "#4f5675",
    softBg: "#f3f4ff",
  },
  {
    id: "violet",
    label: "Fluent Violet",
    swatch: "#7c3aed",
    primary: "#7c3aed",
    dark: "#2e1065",
    purple: "#8b5cf6",
    indigo: "#5b21b6",
    blue: "#6d28d9",
    lime: "#c084fc",
    tint: "#f5f3ff",
    border: "#ede9fe",
    input: "#ddd6fe",
    muted: "#f8f6ff",
    mutedForeground: "#5f5478",
    softBg: "#f6f3ff",
  },
  {
    id: "teal",
    label: "Modern Teal",
    swatch: "#0d9488",
    primary: "#0d9488",
    dark: "#134e4a",
    purple: "#14b8a6",
    indigo: "#0f766e",
    blue: "#0284c7",
    lime: "#2dd4bf",
    tint: "#f0fdfa",
    border: "#ccfbf1",
    input: "#99f6e4",
    muted: "#f2fbfa",
    mutedForeground: "#496966",
    softBg: "#eff9f8",
  },
  {
    id: "rose",
    label: "Coral Rose",
    swatch: "#e11d48",
    primary: "#e11d48",
    dark: "#4c0519",
    purple: "#f43f5e",
    indigo: "#9f1239",
    blue: "#be123c",
    lime: "#fb7185",
    tint: "#fff1f2",
    border: "#ffe4e6",
    input: "#fecdd3",
    muted: "#fdf4f5",
    mutedForeground: "#70535a",
    softBg: "#fcf3f4",
  },
  {
    id: "amber",
    label: "Warm Amber",
    swatch: "#d97706",
    primary: "#d97706",
    dark: "#451a03",
    purple: "#f59e0b",
    indigo: "#92400e",
    blue: "#b45309",
    lime: "#fbbf24",
    tint: "#fffbeb",
    border: "#fef3c7",
    input: "#fde68a",
    muted: "#fcf8ee",
    mutedForeground: "#6b5d47",
    softBg: "#fbf7ec",
  },
  {
    id: "slate",
    label: "Graphite Slate",
    swatch: "#334155",
    primary: "#334155",
    dark: "#0f172a",
    purple: "#475569",
    indigo: "#1e293b",
    blue: "#475569",
    lime: "#94a3b8",
    tint: "#f1f5f9",
    border: "#e2e8f0",
    input: "#cbd5e1",
    muted: "#f8fafc",
    mutedForeground: "#475569",
    softBg: "#f1f5f9",
  },
];

const RADIUS_VALUES: Record<RadiusMode, string> = {
  sharp: "0.25rem",
  default: "0.625rem",
  rounded: "1rem",
};

const VALID_COLOR = new Set<ColorPresetId>(COLOR_PRESETS.map((p) => p.id));
const VALID_APPEARANCE = new Set<AppearanceMode>(["light", "soft", "dark"]);
const VALID_SIDEBAR = new Set<SidebarStyleMode>(["light", "tinted", "dark"]);
const VALID_NAV_VIEW = new Set<NavViewMode>(["list", "tiles", "icons", "compact"]);
const VALID_LAUNCHER_VIEW = new Set<LauncherViewMode>(["tiles", "icons", "list", "compact"]);
const VALID_DENSITY = new Set<DensityMode>(["comfortable", "compact", "spacious"]);
const VALID_DIM = new Set<BackgroundDimMode>(["soft", "medium", "clear"]);
const VALID_RADIUS = new Set<RadiusMode>(["default", "sharp", "rounded"]);

export function normalizeThemePreferences(
  raw?: Partial<UserThemePreferences> | null
): UserThemePreferences {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_THEME_PREFERENCES };
  }
  return {
    colorPreset: VALID_COLOR.has(raw.colorPreset as ColorPresetId)
      ? (raw.colorPreset as ColorPresetId)
      : DEFAULT_THEME_PREFERENCES.colorPreset,
    appearance: VALID_APPEARANCE.has(raw.appearance as AppearanceMode)
      ? (raw.appearance as AppearanceMode)
      : DEFAULT_THEME_PREFERENCES.appearance,
    sidebarStyle: VALID_SIDEBAR.has(raw.sidebarStyle as SidebarStyleMode)
      ? (raw.sidebarStyle as SidebarStyleMode)
      : DEFAULT_THEME_PREFERENCES.sidebarStyle,
    navViewMode: VALID_NAV_VIEW.has(raw.navViewMode as NavViewMode)
      ? (raw.navViewMode as NavViewMode)
      : DEFAULT_THEME_PREFERENCES.navViewMode,
    launcherViewMode: VALID_LAUNCHER_VIEW.has(raw.launcherViewMode as LauncherViewMode)
      ? (raw.launcherViewMode as LauncherViewMode)
      : DEFAULT_THEME_PREFERENCES.launcherViewMode,
    density: VALID_DENSITY.has(raw.density as DensityMode)
      ? (raw.density as DensityMode)
      : DEFAULT_THEME_PREFERENCES.density,
    radius: VALID_RADIUS.has(raw.radius as RadiusMode)
      ? (raw.radius as RadiusMode)
      : DEFAULT_THEME_PREFERENCES.radius,
    showDashboardHub:
      typeof raw.showDashboardHub === "boolean"
        ? raw.showDashboardHub
        : DEFAULT_THEME_PREFERENCES.showDashboardHub,
    backgroundDim: VALID_DIM.has(raw.backgroundDim as BackgroundDimMode)
      ? (raw.backgroundDim as BackgroundDimMode)
      : DEFAULT_THEME_PREFERENCES.backgroundDim,
  };
}

export function getColorPreset(id: ColorPresetId): ColorPresetDefinition {
  return COLOR_PRESETS.find((p) => p.id === id) ?? COLOR_PRESETS[0];
}

export function applyThemeToDocument(prefs: UserThemePreferences): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const preset = getColorPreset(prefs.colorPreset);
  const isDark = prefs.appearance === "dark";

  root.dataset.themePreset = preset.id;
  root.dataset.themeAppearance = prefs.appearance;
  root.dataset.themeSidebar = prefs.sidebarStyle;
  root.dataset.themeDensity = prefs.density;
  root.dataset.navView = prefs.navViewMode;

  const style = root.style;
  style.setProperty("--primary", preset.primary);
  style.setProperty("--ring", preset.primary);
  style.setProperty("--brand-primary", preset.primary);
  style.setProperty("--brand-dark", preset.dark);
  style.setProperty("--brand-purple", preset.purple);
  style.setProperty("--brand-indigo", isDark ? "#f1f5f9" : preset.indigo);
  style.setProperty("--brand-blue", preset.blue);
  style.setProperty("--brand-lime", preset.lime);
  style.setProperty("--brand-tint", isDark ? "#1e293b" : preset.tint);
  style.setProperty("--secondary", isDark ? "#1e293b" : preset.tint);
  style.setProperty("--secondary-foreground", isDark ? "#f1f5f9" : preset.dark);
  style.setProperty("--accent", isDark ? "#243045" : preset.tint);
  style.setProperty("--accent-foreground", isDark ? "#f8fafc" : preset.indigo);
  style.setProperty("--sidebar-primary", preset.primary);
  style.setProperty("--sidebar-accent", isDark || prefs.sidebarStyle === "dark" ? "#1e293b" : preset.tint);
  style.setProperty(
    "--sidebar-accent-foreground",
    isDark || prefs.sidebarStyle === "dark" ? "#f8fafc" : preset.indigo
  );
  style.setProperty("--radius", RADIUS_VALUES[prefs.radius]);
  style.setProperty("--theme-soft-bg", preset.softBg);

  if (isDark) {
    style.setProperty("--background", "#0f172a");
    style.setProperty("--foreground", "#f1f5f9");
    style.setProperty("--card", "#1e293b");
    style.setProperty("--card-foreground", "#f1f5f9");
    style.setProperty("--popover", "#1e293b");
    style.setProperty("--popover-foreground", "#f1f5f9");
    style.setProperty("--border", "#334155");
    style.setProperty("--input", "#334155");
    style.setProperty("--muted", "#1e293b");
    style.setProperty("--muted-foreground", "#94a3b8");
  } else {
    style.setProperty("--background", "#ffffff");
    style.setProperty("--foreground", "#142413");
    style.setProperty("--card", "#ffffff");
    style.setProperty("--card-foreground", "#142413");
    style.setProperty("--popover", "#ffffff");
    style.setProperty("--popover-foreground", "#142413");
    style.setProperty("--border", preset.border);
    style.setProperty("--input", preset.input);
    style.setProperty("--muted", preset.muted);
    style.setProperty("--muted-foreground", preset.mutedForeground);
  }
}
