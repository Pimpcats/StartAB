import { useState } from "react";
import { SettingsGroup } from "../components/controls";
import { useConfig } from "../state/ConfigContext";

export function About() {
  const { reset, exportJson } = useConfig();
  const [copied, setCopied] = useState(false);

  const handleExport = async () => {
    const json = exportJson();
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable — fall back to a download.
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "startab-config.json";
      link.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="page">
      <div className="page__intro">
        <h1 className="page__title">About</h1>
        <p className="page__subtitle">StartAB — a faithful recreation of the StartAllBack control panel.</p>
      </div>

      <SettingsGroup title="Configuration">
        <p className="about__text">
          Every setting is saved to your browser automatically. You can export the
          current configuration as JSON or reset everything to defaults.
        </p>
        <p className="about__text">
          <strong>Apply to a real Windows desktop:</strong> settings badged{" "}
          <span className="scope scope--windows">Windows</span> can be applied
          for real — no admin rights needed. Easiest: install the StartAB
          desktop app (<code>StartAB-Setup.exe</code>) and use its{" "}
          <em>Apply now</em> panel, which appears automatically when the app is
          running. Alternatively, export your configuration and run{" "}
          <code>tools/windows/Apply-StartAB.ps1</code> (use <code>-DryRun</code>{" "}
          first to preview; every run writes a backup you can restore with{" "}
          <code>-Revert</code>). Settings badged{" "}
          <span className="scope scope--preview">Preview only</span> exist only
          in the mock preview, because Windows offers no supported way to change
          them without shell injection.
        </p>
        <div className="about__actions">
          <button type="button" className="btn btn--primary" onClick={handleExport}>
            {copied ? "Copied!" : "Export configuration"}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              if (confirm("Reset all settings to their defaults?")) reset();
            }}
          >
            Reset to defaults
          </button>
        </div>
      </SettingsGroup>

      <SettingsGroup title="Project">
        <p className="about__text">
          This is an independent, open re-creation of the StartAllBack
          configuration UI built for learning and customization. It is not
          affiliated with, endorsed by, or connected to StartAllBack or its
          developers.
        </p>
        <p className="about__meta">Version 0.1.0</p>
      </SettingsGroup>
    </div>
  );
}
