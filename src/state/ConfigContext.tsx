import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  applyThemePreset,
  DEFAULT_CONFIG,
  loadConfig,
  saveConfig,
  type AppConfig,
  type ThemePreset,
} from "./config";

type Section = keyof Omit<AppConfig, "theme">;

interface ConfigContextValue {
  config: AppConfig;
  /** Patch a group of settings (e.g. `update("taskbar", { iconAlignment: "center" })`). */
  update: <S extends Section>(section: S, patch: Partial<AppConfig[S]>) => void;
  setTheme: (theme: ThemePreset) => void;
  reset: () => void;
  exportJson: () => string;
}

const ConfigContext = createContext<ConfigContextValue | null>(null);

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<AppConfig>(() => loadConfig());

  useEffect(() => {
    saveConfig(config);
  }, [config]);

  const value = useMemo<ConfigContextValue>(
    () => ({
      config,
      update: (section, patch) =>
        setConfig((prev) => ({
          ...prev,
          [section]: { ...prev[section], ...patch },
        })),
      setTheme: (theme) => setConfig((prev) => applyThemePreset(prev, theme)),
      reset: () => setConfig(DEFAULT_CONFIG),
      exportJson: () => JSON.stringify(config, null, 2),
    }),
    [config],
  );

  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>;
}

export function useConfig(): ConfigContextValue {
  const ctx = useContext(ConfigContext);
  if (!ctx) throw new Error("useConfig must be used within a ConfigProvider");
  return ctx;
}
