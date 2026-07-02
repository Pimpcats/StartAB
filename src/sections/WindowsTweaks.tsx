import { Row, SettingsGroup, Toggle } from "../components/controls";
import { useConfig } from "../state/ConfigContext";

export function WindowsTweaks() {
  const { config, update } = useConfig();
  const w = config.windowsTweaks;

  return (
    <div className="page">
      <div className="page__intro">
        <h1 className="page__title">Windows tweaks</h1>
        <p className="page__subtitle">
          Popular quality-of-life settings the Windows applier can genuinely
          apply to your desktop — all per-user, no admin rights needed. Export
          your configuration from the About page and run{" "}
          <code>Apply-StartAB.ps1</code> on your Windows machine.
        </p>
      </div>

      <SettingsGroup title="File Explorer">
        <Row
          label="Show file name extensions"
          hint="Display .txt, .exe, etc. — strongly recommended."
          scope="windows"
          control={<Toggle checked={w.showFileExtensions} onChange={(v) => update("windowsTweaks", { showFileExtensions: v })} />}
        />
        <Row
          label="Show hidden files and folders"
          scope="windows"
          control={<Toggle checked={w.showHiddenFiles} onChange={(v) => update("windowsTweaks", { showHiddenFiles: v })} />}
        />
        <Row
          label="Open File Explorer to This PC"
          hint="Instead of the Home / Quick Access view."
          scope="windows"
          control={<Toggle checked={w.launchToThisPC} onChange={(v) => update("windowsTweaks", { launchToThisPC: v })} />}
        />
        <Row
          label="Show full path in the title bar"
          scope="windows"
          control={<Toggle checked={w.fullPathInTitleBar} onChange={(v) => update("windowsTweaks", { fullPathInTitleBar: v })} />}
        />
      </SettingsGroup>

      <SettingsGroup title="Taskbar">
        <Row
          label="Add “End task” to taskbar right-click"
          hint="Force-close apps straight from the taskbar (Windows 11 22H2+)."
          scope="windows"
          control={<Toggle checked={w.endTaskOnTaskbar} onChange={(v) => update("windowsTweaks", { endTaskOnTaskbar: v })} />}
        />
      </SettingsGroup>
    </div>
  );
}
