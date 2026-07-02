# StartAB Windows applier

Applies your StartAB configuration to a **real Windows desktop** — the subset
of settings Windows officially supports — using only the per-user (`HKCU`)
registry. **No administrator rights required.** Fully reversible.

## Requirements

- Windows 10 or Windows 11
- Windows PowerShell 5.1 (built in) or PowerShell 7+
- No admin, no installs

## Usage

1. In the StartAB app, go to **About → Export configuration** and save the JSON
   (or paste the copied JSON into a file named `startab-config.json`).
2. Copy `Apply-StartAB.ps1` and your config to the same folder on your Windows
   machine.
3. Preview what would change (writes nothing):

   ```powershell
   .\Apply-StartAB.ps1 -ConfigPath .\startab-config.json -DryRun
   ```

4. Apply for real:

   ```powershell
   .\Apply-StartAB.ps1 -ConfigPath .\startab-config.json
   ```

   Explorer restarts automatically so the changes take effect (your open
   windows' desktop shell reloads for a couple of seconds; apps are not
   closed). Use `-NoRestart` to skip that.

> If script execution is blocked, run it as:
> `powershell -ExecutionPolicy Bypass -File .\Apply-StartAB.ps1 -ConfigPath .\startab-config.json`
> (per-process only; no system policy is changed).

## Backups and revert

Every apply first snapshots the prior value of every registry entry it is about
to touch into `startab-backup-<timestamp>.json` next to your config. Restore
any backup with:

```powershell
.\Apply-StartAB.ps1 -Revert .\startab-backup-20260702-101500.json
```

## What gets applied vs. skipped

Settings badged **Windows** in the app UI are applied. Settings badged
**Preview only** are skipped **with an explanation printed** — those are the
ones Windows provides no supported way to change (moving the taskbar, classic
Start menu styles, the classic ribbon, transparency, right-aligned icons).
Version-dependent settings (seconds in clock, combine buttons, End task) are
guarded by Windows build checks and skipped with the reason when unsupported.

See [`docs/windows-applier-scope.md`](../../docs/windows-applier-scope.md) for
the full support matrix.

## Safety notes

- Only `HKEY_CURRENT_USER` is written — nothing machine-wide, hence no admin.
- Re-running with the same config is harmless (idempotent end-states).
- The classic context menu tweak is widely used and reversible, but it is an
  unofficial key; a future Windows update may reset it.
- Still cautious? Create a restore point or test in a VM first, and always
  start with `-DryRun`.
