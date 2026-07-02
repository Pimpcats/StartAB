import { Row, SettingsGroup, Toggle } from "../components/controls";
import { useConfig } from "../state/ConfigContext";

export function Explorer() {
  const { config, update } = useConfig();
  const e = config.explorer;

  return (
    <div className="page">
      <div className="page__intro">
        <h1 className="page__title">File Explorer</h1>
        <p className="page__subtitle">Restore the classic ribbon, context menus, and navigation behavior.</p>
      </div>

      <SettingsGroup title="Command surfaces">
        <Row
          label="Classic ribbon / command bar"
          hint="Brings back the full Windows 10 ribbon."
          scope="preview"
          control={<Toggle checked={e.classicRibbon} onChange={(v) => update("explorer", { classicRibbon: v })} />}
        />
        <Row
          label="Classic context menu"
          hint="Skips the “Show more options” submenu."
          scope="windows"
          control={<Toggle checked={e.classicContextMenu} onChange={(v) => update("explorer", { classicContextMenu: v })} />}
        />
        <Row
          label="Classic search box"
          scope="preview"
          control={<Toggle checked={e.classicSearchBox} onChange={(v) => update("explorer", { classicSearchBox: v })} />}
        />
        <Row
          label="Show the details pane"
          scope="preview"
          control={<Toggle checked={e.detailsPane} onChange={(v) => update("explorer", { detailsPane: v })} />}
        />
      </SettingsGroup>

      <SettingsGroup title="Navigation pane">
        <Row
          label="Show all folders"
          scope="windows"
          control={<Toggle checked={e.showAllFolders} onChange={(v) => update("explorer", { showAllFolders: v })} />}
        />
        <Row
          label="Expand to current folder"
          scope="windows"
          control={<Toggle checked={e.expandToCurrentFolder} onChange={(v) => update("explorer", { expandToCurrentFolder: v })} />}
        />
        <Row
          label="Show drive letters"
          scope="preview"
          control={<Toggle checked={e.showDriveLetters} onChange={(v) => update("explorer", { showDriveLetters: v })} />}
        />
      </SettingsGroup>

      <SettingsGroup title="Appearance">
        <Row
          label="Disable rounded corners"
          hint="Use square window corners in Explorer."
          scope="preview"
          control={<Toggle checked={e.disableRoundedCorners} onChange={(v) => update("explorer", { disableRoundedCorners: v })} />}
        />
      </SettingsGroup>
    </div>
  );
}
