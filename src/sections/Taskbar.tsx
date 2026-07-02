import {
  Dropdown,
  Row,
  SegmentedControl,
  SettingsGroup,
  Slider,
  Toggle,
} from "../components/controls";
import { useConfig } from "../state/ConfigContext";

export function Taskbar() {
  const { config, update } = useConfig();
  const t = config.taskbar;
  const off = !t.enhancedClassic;

  return (
    <div className="page">
      <div className="page__intro">
        <h1 className="page__title">Taskbar</h1>
        <p className="page__subtitle">Reposition, resize, and restore classic taskbar behavior.</p>
      </div>

      <SettingsGroup title="General">
        <Row
          label="Use the enhanced classic taskbar"
          hint="Unlocks moving and resizing the taskbar."
          scope="preview"
          control={<Toggle checked={t.enhancedClassic} onChange={(v) => update("taskbar", { enhancedClassic: v })} />}
        />
        <Row
          label="Location on screen"
          scope="preview"
          disabled={off}
          control={
            <Dropdown
              disabled={off}
              value={t.location}
              onChange={(v) => update("taskbar", { location: v })}
              options={[
                { value: "bottom", label: "Bottom" },
                { value: "top", label: "Top" },
                { value: "left", label: "Left" },
                { value: "right", label: "Right" },
              ]}
            />
          }
        />
        <Row
          label="Taskbar size"
          scope="preview"
          disabled={off}
          control={
            <SegmentedControl
              disabled={off}
              value={t.size}
              onChange={(v) => update("taskbar", { size: v })}
              options={[
                { value: "small", label: "Small" },
                { value: "medium", label: "Medium" },
                { value: "large", label: "Large" },
              ]}
            />
          }
        />
        <Row
          label="Taskbar icon alignment"
          hint="Left and Center apply to real Windows 11; Right exists in the preview only."
          scope="windows"
          disabled={off}
          control={
            <SegmentedControl
              disabled={off}
              value={t.iconAlignment}
              onChange={(v) => update("taskbar", { iconAlignment: v })}
              options={[
                { value: "left", label: "Left" },
                { value: "center", label: "Center" },
                { value: "right", label: "Right" },
              ]}
            />
          }
        />
      </SettingsGroup>

      <SettingsGroup title="Buttons">
        <Row
          label="Combine taskbar buttons"
          scope="windows"
          disabled={off}
          control={
            <Dropdown
              disabled={off}
              value={t.combineButtons}
              onChange={(v) => update("taskbar", { combineButtons: v })}
              options={[
                { value: "always", label: "Always combine" },
                { value: "whenFull", label: "When taskbar is full" },
                { value: "never", label: "Never combine" },
              ]}
            />
          }
        />
        <Row
          label="Show labels on buttons"
          scope="preview"
          disabled={off || t.combineButtons === "always"}
          hint={t.combineButtons === "always" ? "Unavailable while buttons are always combined." : undefined}
          control={
            <Toggle
              disabled={off || t.combineButtons === "always"}
              checked={t.showLabels}
              onChange={(v) => update("taskbar", { showLabels: v })}
            />
          }
        />
        <Row
          label="Show taskbar on all displays"
          scope="windows"
          disabled={off}
          control={<Toggle disabled={off} checked={t.showOnAllDisplays} onChange={(v) => update("taskbar", { showOnAllDisplays: v })} />}
        />
      </SettingsGroup>

      <SettingsGroup title="System tray">
        <Row
          label="Show system tray"
          scope="preview"
          disabled={off}
          control={<Toggle disabled={off} checked={t.showSystemTray} onChange={(v) => update("taskbar", { showSystemTray: v })} />}
        />
        <Row
          label="Show seconds in the clock"
          scope="windows"
          disabled={off || !t.showSystemTray}
          control={
            <Toggle
              disabled={off || !t.showSystemTray}
              checked={t.showClockSeconds}
              onChange={(v) => update("taskbar", { showClockSeconds: v })}
            />
          }
        />
        <Row
          label="Transparency"
          scope="preview"
          disabled={off}
          control={<Slider disabled={off} value={t.transparency} onChange={(v) => update("taskbar", { transparency: v })} />}
        />
      </SettingsGroup>
    </div>
  );
}
