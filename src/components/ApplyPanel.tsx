import { useEffect, useState } from "react";
import { useConfig } from "../state/ConfigContext";

// Present only when the page is served by the StartAB desktop app (the exe
// injects this token); the standalone HTML / dev server renders nothing.
const TOKEN: string | undefined = (window as { __STARTAB_TOKEN__?: string })
  .__STARTAB_TOKEN__;

interface PlanOp {
  setting: string;
  label: string;
  detail: string;
}
interface PlanSkip {
  setting: string;
  reason: string;
}
interface PlanResult {
  ops: PlanOp[];
  skips: PlanSkip[];
}
interface ApplyResult {
  applied?: string[];
  skips?: PlanSkip[];
  backupPath?: string;
  explorerRestarted?: boolean;
  error?: string;
}

async function api<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-StartAB-Token": TOKEN ?? "",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

export function ApplyPanel() {
  const { config } = useConfig();
  const [agent, setAgent] = useState<{ version: string; platform: string } | null>(null);
  const [plan, setPlan] = useState<PlanResult | null>(null);
  const [result, setResult] = useState<ApplyResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!TOKEN) return;
    fetch("/api/ping")
      .then((r) => r.json())
      .then((info) => setAgent(info))
      .catch(() => setAgent(null));
  }, []);

  if (!TOKEN || !agent) return null;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const preview = () =>
    run(async () => {
      setResult(null);
      setPlan(await api<PlanResult>("/api/plan", { config }));
    });

  const apply = () =>
    run(async () => {
      if (
        !confirm(
          "Apply these settings to Windows now?\n\nEverything is per-user (no admin) and a backup is written first. Explorer will restart briefly.",
        )
      )
        return;
      setPlan(null);
      const r = await api<ApplyResult>("/api/apply", { config });
      if (r.error) setError(r.error);
      setResult(r);
    });

  const revert = (backupPath: string) =>
    run(async () => {
      const r = await api<{ restored: number; error?: string }>("/api/revert", { backupPath });
      if (r.error) setError(r.error);
      else {
        setResult(null);
        setPlan(null);
        alert(`Restored ${r.restored} registry entr${r.restored === 1 ? "y" : "ies"}.`);
      }
    });

  return (
    <div className="applypanel">
      <div className="applypanel__head">
        <span className="applypanel__dot" />
        Desktop app connected
        <span className="applypanel__meta">
          v{agent.version}
          {agent.platform !== "windows" && " · simulated registry"}
        </span>
      </div>
      <p className="applypanel__blurb">
        Settings badged <span className="scope scope--windows">Windows</span> can
        be applied to this PC for real. A backup is saved before every apply.
      </p>
      <div className="applypanel__actions">
        <button type="button" className="btn" disabled={busy} onClick={preview}>
          Preview changes
        </button>
        <button type="button" className="btn btn--primary" disabled={busy} onClick={apply}>
          Apply now
        </button>
      </div>

      {error && <div className="applypanel__error">{error}</div>}

      {plan && (
        <div className="applypanel__report">
          <strong>{plan.ops.length} change(s) would be made:</strong>
          <ul>
            {plan.ops.map((op) => (
              <li key={op.setting} title={op.detail}>
                {op.label}
              </li>
            ))}
          </ul>
          {plan.skips.length > 0 && (
            <>
              <strong>{plan.skips.length} skipped:</strong>
              <ul className="applypanel__skips">
                {plan.skips.map((s) => (
                  <li key={s.setting}>{s.reason}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {result && !result.error && (
        <div className="applypanel__report">
          <strong>Applied {result.applied?.length ?? 0} change(s).</strong>
          {result.explorerRestarted && <div>Explorer was restarted.</div>}
          {result.backupPath && (
            <div className="applypanel__backup">
              Backup saved.{" "}
              <button
                type="button"
                className="applypanel__revert"
                disabled={busy}
                onClick={() => revert(result.backupPath!)}
              >
                Undo (revert)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
