import { useConfig } from "../state/ConfigContext";
import type { ThemePreset } from "../state/config";

const PRESETS: { value: ThemePreset; name: string; blurb: string }[] = [
  { value: "proper11", name: "Proper11", blurb: "Refined Windows 11 look with a centered taskbar and rounded corners." },
  { value: "kinda10", name: "Kinda10", blurb: "Windows 10 style — left-aligned icons, square corners, two-column Start." },
  { value: "remastered7", name: "Remastered7", blurb: "Classic Windows 7 feel with labelled buttons and the legacy Start menu." },
];

export function Welcome() {
  const { config, setTheme } = useConfig();

  return (
    <div className="page">
      <div className="page__intro">
        <h1 className="page__title">Welcome to StartAB</h1>
        <p className="page__subtitle">
          Bring back the Start menu, taskbar, and File Explorer you know. Pick a
          starting theme, then fine-tune everything from the sections on the left.
        </p>
      </div>

      <div className="presets">
        {PRESETS.map((p) => (
          <button
            key={p.value}
            type="button"
            className={"preset" + (config.theme === p.value ? " preset--active" : "")}
            onClick={() => setTheme(p.value)}
          >
            <div className={"preset__thumb preset__thumb--" + p.value} aria-hidden="true">
              <span className="preset__thumb-start" />
              <span className="preset__thumb-bar" />
            </div>
            <span className="preset__name">{p.name}</span>
            <span className="preset__blurb">{p.blurb}</span>
            {config.theme === p.value && <span className="preset__badge">Active</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
