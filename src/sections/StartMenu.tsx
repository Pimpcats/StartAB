import {
  Dropdown,
  Row,
  SegmentedControl,
  SettingsGroup,
  Toggle,
} from "../components/controls";
import { useConfig } from "../state/ConfigContext";

export function StartMenu() {
  const { config, update } = useConfig();
  const s = config.startMenu;
  const off = !s.enabled;

  return (
    <div className="page">
      <div className="page__intro">
        <h1 className="page__title">Start menu</h1>
        <p className="page__subtitle">Choose the layout and contents of your Start menu.</p>
      </div>

      <SettingsGroup title="General">
        <Row
          label="Use the enhanced classic Start menu"
          hint="Replaces the default menu with the classic experience."
          scope="preview"
          control={<Toggle checked={s.enabled} onChange={(v) => update("startMenu", { enabled: v })} />}
        />
        <Row
          label="Visual style"
          scope="preview"
          disabled={off}
          control={
            <Dropdown
              disabled={off}
              value={s.style}
              onChange={(v) => update("startMenu", { style: v })}
              options={[
                { value: "proper11", label: "Proper11" },
                { value: "kinda10", label: "Kinda10" },
                { value: "remastered7", label: "Remastered7" },
              ]}
            />
          }
        />
        <Row
          label="Icon size"
          scope="preview"
          disabled={off}
          control={
            <SegmentedControl
              disabled={off}
              value={s.iconSize}
              onChange={(v) => update("startMenu", { iconSize: v })}
              options={[
                { value: "small", label: "Small" },
                { value: "medium", label: "Medium" },
                { value: "large", label: "Large" },
              ]}
            />
          }
        />
        <Row
          label="Layout"
          scope="preview"
          disabled={off}
          control={
            <SegmentedControl
              disabled={off}
              value={s.columns}
              onChange={(v) => update("startMenu", { columns: v })}
              options={[
                { value: "one", label: "One column" },
                { value: "two", label: "Two columns" },
              ]}
            />
          }
        />
        <Row
          label="Compact mode"
          hint="Tighter spacing between items."
          scope="preview"
          disabled={off}
          control={
            <Toggle disabled={off} checked={s.compactMode} onChange={(v) => update("startMenu", { compactMode: v })} />
          }
        />
      </SettingsGroup>

      <SettingsGroup title="Contents">
        <Row
          label="Highlight newly installed programs"
          scope="preview"
          disabled={off}
          control={
            <Toggle disabled={off} checked={s.highlightNewlyInstalled} onChange={(v) => update("startMenu", { highlightNewlyInstalled: v })} />
          }
        />
        <Row
          label="Show recently added apps"
          scope="windows"
          disabled={off}
          control={
            <Toggle disabled={off} checked={s.showRecentlyAdded} onChange={(v) => update("startMenu", { showRecentlyAdded: v })} />
          }
        />
        <Row
          label="Show most frequently used"
          scope="windows"
          disabled={off}
          control={
            <Toggle disabled={off} checked={s.showFrequentlyUsed} onChange={(v) => update("startMenu", { showFrequentlyUsed: v })} />
          }
        />
        <Row
          label="Show recent files in jump lists"
          scope="windows"
          disabled={off}
          control={
            <Toggle disabled={off} checked={s.showRecentFiles} onChange={(v) => update("startMenu", { showRecentFiles: v })} />
          }
        />
        <Row
          label="Show user picture"
          scope="preview"
          disabled={off}
          control={
            <Toggle disabled={off} checked={s.showUserPicture} onChange={(v) => update("startMenu", { showUserPicture: v })} />
          }
        />
      </SettingsGroup>
    </div>
  );
}
