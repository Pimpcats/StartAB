import {
  ColorInput,
  Row,
  SegmentedControl,
  SettingsGroup,
  Toggle,
} from "../components/controls";
import { useConfig } from "../state/ConfigContext";

export function Appearance() {
  const { config, update } = useConfig();
  const a = config.appearance;

  return (
    <div className="page">
      <div className="page__intro">
        <h1 className="page__title">Appearance</h1>
        <p className="page__subtitle">Theming, transparency, and accent colors across the shell.</p>
      </div>

      <SettingsGroup title="Transparency">
        <Row
          label="Translucent taskbar"
          scope="preview"
          control={<Toggle checked={a.translucentTaskbar} onChange={(v) => update("appearance", { translucentTaskbar: v })} />}
        />
        <Row
          label="Translucent Start menu"
          scope="preview"
          control={<Toggle checked={a.translucentStartMenu} onChange={(v) => update("appearance", { translucentStartMenu: v })} />}
        />
        <Row
          label="Dynamic transparency"
          hint="Become opaque when a window is maximized."
          scope="preview"
          control={<Toggle checked={a.dynamicTransparency} onChange={(v) => update("appearance", { dynamicTransparency: v })} />}
        />
      </SettingsGroup>

      <SettingsGroup title="Color">
        <Row
          label="Colorize taskbar and Start menu"
          scope="preview"
          control={<Toggle checked={a.colorize} onChange={(v) => update("appearance", { colorize: v })} />}
        />
        <Row
          label="Accent color"
          scope="preview"
          disabled={!a.colorize}
          control={
            <ColorInput disabled={!a.colorize} value={a.accentColor} onChange={(v) => update("appearance", { accentColor: v })} />
          }
        />
        <Row
          label="Dark mode"
          scope="preview"
          control={<Toggle checked={a.darkMode} onChange={(v) => update("appearance", { darkMode: v })} />}
        />
      </SettingsGroup>

      <SettingsGroup title="Shape">
        <Row
          label="Window corners"
          scope="preview"
          control={
            <SegmentedControl
              value={a.corners}
              onChange={(v) => update("appearance", { corners: v })}
              options={[
                { value: "rounded", label: "Rounded" },
                { value: "square", label: "Square" },
              ]}
            />
          }
        />
      </SettingsGroup>
    </div>
  );
}
