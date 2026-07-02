// Central configuration model for the StartAB control panel.
//
// This mirrors the options surfaced by StartAllBack across its four main
// areas. Each value is a plain serializable primitive so the whole config
// can be persisted to localStorage and exported as JSON.

export type ThemePreset = "proper11" | "kinda10" | "remastered7";

export type StartMenuStyle = "proper11" | "kinda10" | "remastered7";
export type StartIconSize = "small" | "medium" | "large";
export type StartColumns = "one" | "two";

export type TaskbarLocation = "bottom" | "top" | "left" | "right";
export type CombineButtons = "always" | "whenFull" | "never";
export type TaskbarSize = "small" | "medium" | "large";
export type TaskbarAlignment = "left" | "center" | "right";

export type CornerStyle = "rounded" | "square";

export interface AppConfig {
  // Global theme preset applied from the Welcome screen.
  theme: ThemePreset;

  startMenu: {
    enabled: boolean;
    style: StartMenuStyle;
    iconSize: StartIconSize;
    columns: StartColumns;
    highlightNewlyInstalled: boolean;
    showRecentlyAdded: boolean;
    showFrequentlyUsed: boolean;
    showRecentFiles: boolean;
    showUserPicture: boolean;
    compactMode: boolean;
  };

  taskbar: {
    enhancedClassic: boolean;
    location: TaskbarLocation;
    combineButtons: CombineButtons;
    iconAlignment: TaskbarAlignment;
    size: TaskbarSize;
    showLabels: boolean;
    showOnAllDisplays: boolean;
    showClockSeconds: boolean;
    showSystemTray: boolean;
    transparency: number; // 0–100
  };

  explorer: {
    classicRibbon: boolean;
    classicContextMenu: boolean;
    classicSearchBox: boolean;
    detailsPane: boolean;
    showAllFolders: boolean;
    expandToCurrentFolder: boolean;
    showDriveLetters: boolean;
    disableRoundedCorners: boolean;
  };

  appearance: {
    translucentTaskbar: boolean;
    translucentStartMenu: boolean;
    colorize: boolean;
    accentColor: string; // hex
    corners: CornerStyle;
    dynamicTransparency: boolean;
    darkMode: boolean;
  };

  // Registry-backed tweaks that the Windows applier (tools/windows) can
  // genuinely apply — every one of these works without admin rights.
  windowsTweaks: {
    showFileExtensions: boolean;
    showHiddenFiles: boolean;
    launchToThisPC: boolean;
    fullPathInTitleBar: boolean;
    endTaskOnTaskbar: boolean;
  };
}

export const DEFAULT_CONFIG: AppConfig = {
  theme: "proper11",
  startMenu: {
    enabled: true,
    style: "remastered7",
    iconSize: "medium",
    columns: "two",
    highlightNewlyInstalled: true,
    showRecentlyAdded: true,
    showFrequentlyUsed: true,
    showRecentFiles: true,
    showUserPicture: true,
    compactMode: false,
  },
  taskbar: {
    enhancedClassic: true,
    location: "bottom",
    combineButtons: "whenFull",
    iconAlignment: "left",
    size: "medium",
    showLabels: true,
    showOnAllDisplays: false,
    showClockSeconds: false,
    showSystemTray: true,
    transparency: 20,
  },
  explorer: {
    classicRibbon: true,
    classicContextMenu: true,
    classicSearchBox: false,
    detailsPane: false,
    showAllFolders: true,
    expandToCurrentFolder: true,
    showDriveLetters: true,
    disableRoundedCorners: false,
  },
  appearance: {
    translucentTaskbar: true,
    translucentStartMenu: false,
    colorize: false,
    accentColor: "#0a7c6f",
    corners: "rounded",
    dynamicTransparency: false,
    darkMode: false,
  },
  windowsTweaks: {
    showFileExtensions: true,
    showHiddenFiles: false,
    launchToThisPC: true,
    fullPathInTitleBar: false,
    endTaskOnTaskbar: false,
  },
};

const STORAGE_KEY = "startab.config.v1";

/** Deep-merge persisted config over defaults so new fields stay populated. */
function mergeConfig(saved: unknown): AppConfig {
  if (!saved || typeof saved !== "object") return DEFAULT_CONFIG;
  const s = saved as Partial<AppConfig>;
  const taskbar = { ...DEFAULT_CONFIG.taskbar, ...(s.taskbar ?? {}) };

  // Migrate the legacy boolean `centerIcons` to the `iconAlignment` enum.
  const legacyTaskbar = s.taskbar as { centerIcons?: boolean; iconAlignment?: unknown } | undefined;
  if (legacyTaskbar && legacyTaskbar.iconAlignment === undefined && typeof legacyTaskbar.centerIcons === "boolean") {
    taskbar.iconAlignment = legacyTaskbar.centerIcons ? "center" : "left";
  }
  delete (taskbar as { centerIcons?: boolean }).centerIcons;

  return {
    theme: s.theme ?? DEFAULT_CONFIG.theme,
    startMenu: { ...DEFAULT_CONFIG.startMenu, ...(s.startMenu ?? {}) },
    taskbar,
    explorer: { ...DEFAULT_CONFIG.explorer, ...(s.explorer ?? {}) },
    appearance: { ...DEFAULT_CONFIG.appearance, ...(s.appearance ?? {}) },
    windowsTweaks: { ...DEFAULT_CONFIG.windowsTweaks, ...(s.windowsTweaks ?? {}) },
  };
}

export function loadConfig(): AppConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    return mergeConfig(JSON.parse(raw));
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveConfig(config: AppConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore quota / availability errors — settings are best-effort persisted.
  }
}

/**
 * Theme presets adjust several settings at once, mirroring StartAllBack's
 * one-click "Proper11 / Kinda10 / Remastered7" buttons on the Welcome page.
 */
export function applyThemePreset(config: AppConfig, theme: ThemePreset): AppConfig {
  const base: AppConfig = { ...config, theme };
  switch (theme) {
    case "proper11":
      return {
        ...base,
        startMenu: { ...base.startMenu, style: "proper11", columns: "one", compactMode: true },
        taskbar: { ...base.taskbar, iconAlignment: "center", size: "medium", combineButtons: "always" },
        appearance: { ...base.appearance, corners: "rounded", translucentTaskbar: true },
      };
    case "kinda10":
      return {
        ...base,
        startMenu: { ...base.startMenu, style: "kinda10", columns: "two", compactMode: false },
        taskbar: { ...base.taskbar, iconAlignment: "left", size: "medium", combineButtons: "whenFull" },
        appearance: { ...base.appearance, corners: "square", translucentTaskbar: true },
      };
    case "remastered7":
      return {
        ...base,
        startMenu: { ...base.startMenu, style: "remastered7", columns: "two", compactMode: false },
        taskbar: { ...base.taskbar, iconAlignment: "left", size: "medium", combineButtons: "never", showLabels: true },
        appearance: { ...base.appearance, corners: "square", translucentTaskbar: false },
      };
  }
}
