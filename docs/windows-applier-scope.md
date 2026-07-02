# Option 2 — Windows Applier: Scope

> **Status: implemented.** See [`tools/windows/Apply-StartAB.ps1`](../tools/windows/Apply-StartAB.ps1)
> and [`tools/windows/README.md`](../tools/windows/README.md). Phases 1–3 below
> are done (applier with backup/revert/dry-run and build guards, Windows-tweaks
> section in the UI, and Windows / Preview-only badges).

A companion tool that takes a StartAB configuration and applies the subset of
settings that Windows officially supports through the per-user registry — so it
**actually changes your desktop**, with **no administrator rights** and a clean
revert path.

> This is the honest, non-invasive counterpart to StartAllBack. It does **not**
> inject into `explorer.exe`. That means several headline features (moving the
> taskbar, the classic Start menu, the classic Explorer ribbon, taskbar
> transparency) are **out of scope** because Windows provides no supported way
> to do them — only shell injection can, and that is a different, risky project.

## Architecture

```
StartAB web UI  ──exports──▶  startab-config.json  ──read by──▶  Apply-StartAB.ps1
   (existing)                   (existing export)                  (new, PowerShell)
                                                                        │
                                                          writes HKCU registry values
                                                          (backs up first) + restarts
                                                          explorer.exe
```

- The web app already exports its settings as JSON (About → Export). That same
  file is the contract/input for the applier — no new front-end needed.
- The applier is **PowerShell** (ships on every Windows 10/11, no install).
- All writes target `HKEY_CURRENT_USER` → **no admin prompt**.
- A backup of every value's prior state is written before changes, enabling a
  one-command revert.

## Feature support matrix

Legend: ✅ supported via registry · ⚠️ version-dependent / partial · ❌ requires
shell injection (out of scope)

### Taskbar
| StartAB setting | Windows support | Mechanism / notes |
|---|---|---|
| Icon alignment: Left / Center | ✅ | `Advanced\TaskbarAl` (0=left, 1=center) |
| Icon alignment: Right | ❌ | Windows has no right alignment, even via injection |
| Show seconds in clock | ✅ (22H2+) | `Advanced\ShowSecondsInSystemClock` |
| Combine buttons / show labels | ⚠️ | Native only on Win11 23H2+; `TaskbarGlomLevel` reliable on Win10 |
| Taskbar size (small/large) | ⚠️ | `Advanced\TaskbarSi` worked pre-22H2, since removed by Microsoft |
| Show on all displays | ✅ | `Advanced\MMTaskbarEnabled` + related |
| Location: top / left / right | ❌ | Removed in Win11; injection-only |
| Transparency / blur | ❌ | Injection / third-party only |

### Start menu
| StartAB setting | Windows support | Mechanism / notes |
|---|---|---|
| Layout density (more pins/recommendations) | ✅ (22H2+) | `Advanced\Start_Layout` |
| Show recently added / most used | ✅ | `Advanced\Start_TrackProgs`, jump-list keys |
| Show recent files in jump lists | ✅ | `Advanced\Start_TrackDocs` |
| Classic Win7/10 Start menu, columns, icon size | ❌ | Injection-only |

### File Explorer
| StartAB setting | Windows support | Mechanism / notes |
|---|---|---|
| Classic (Win10) right-click context menu | ✅ | `HKCU\Software\Classes\CLSID\{86ca1aa0-...}` (reversible, unofficial but common) |
| Nav pane: show all folders | ✅ | `Advanced\NavPaneShowAllFolders` |
| Nav pane: expand to current folder | ✅ | `Advanced\NavPaneExpandToCurrentFolder` |
| Details pane | ⚠️ | Possible via `Modules\GlobalSettings\DetailsContainer`, finicky |
| Classic ribbon / command bar | ❌ | Injection-only |
| Disable rounded corners | ❌ | DWM hooking / injection-only |

### Bonus tweaks (popular, fully supported, not yet in the UI)
| Tweak | Mechanism |
|---|---|
| Show file extensions | `Advanced\HideFileExt = 0` ✅ |
| Show hidden files | `Advanced\Hidden = 1` ✅ |
| Open Explorer to "This PC" | `Advanced\LaunchTo = 1` ✅ |
| Full path in title bar | `CabinetState\FullPath = 1` ✅ |
| Restore "End Task" on taskbar | `TaskbarDeveloperSettings\TaskbarEndTask` ✅ |

**Bottom line:** roughly the taskbar alignment + clock, the classic context
menu, the Explorer navigation-pane options, and the file-handling tweaks are
genuinely applicable without admin. The signature StartAllBack features
(move/restyle the taskbar, classic Start, classic ribbon) are not.

## Safety model

- **No admin:** every write is under `HKCU`; restarting `explorer.exe` is a
  per-user operation. No elevation prompt.
- **Backup first:** before applying, export current values of every key we touch
  to `startab-backup-<timestamp>.json`.
- **Revert:** `Apply-StartAB.ps1 -Revert <backup.json>` restores prior values.
- **Dry run:** `-DryRun` prints the exact changes without writing.
- **Idempotent:** re-running with the same config is a no-op.
- **Explorer restart:** changes that need it trigger a controlled restart of
  Explorer (with a clear warning), since most taskbar/Explorer keys only take
  effect after that.
- **Unsupported settings:** anything ❌ in the matrix is reported as "skipped —
  not supported by Windows," never silently ignored.

## Deliverables

1. `tools/windows/Apply-StartAB.ps1` — read JSON, back up, apply, restart, report.
2. `tools/windows/registry-map.ps1` (or a data file) — the setting→key mapping,
   with per-build guards (detect Windows build via `CurrentBuildNumber`).
3. A documented JSON contract shared between the web UI and the applier.
4. UI honesty pass: badge each setting in the web app as **"Applies to Windows"**
   vs **"Preview only"** so users know what will actually take effect.
5. `tools/windows/README.md` — usage, requirements, revert instructions.

## Constraints & risks

- **I can't test this here.** This dev environment is Linux; I cannot execute
  PowerShell against a real Windows registry. The scripts can be written and
  statically checked, but **you would need to test them on your Windows machine**
  (a VM snapshot or System Restore point is recommended first).
- **Version drift:** Microsoft changes/removes these keys between Windows builds
  (e.g. `TaskbarSi`). The applier should detect the build and skip keys that
  don't apply, but coverage will vary by version.
- **Unofficial tweaks:** the classic context-menu key is widely used and
  reversible but not officially supported; a Windows update could reset it.
- **Scope honesty:** this will visibly improve the desktop, but it is **not**
  feature-parity with StartAllBack. If you want the full feature set on real
  Windows, the only options are the real StartAllBack/ExplorerPatcher (injection)
  or building such an injector yourself (large, risky, admin-required).

## Suggested phasing

1. **Phase 1 (highest value, lowest risk):** taskbar alignment + show seconds,
   classic context menu, file extensions/hidden files, Explorer "This PC",
   nav-pane options. Plus backup/revert/dry-run. All ✅, all no-admin.
2. **Phase 2:** Start menu layout/tracking keys, full path in title bar, end-task,
   build-version guards for ⚠️ items (combine buttons, taskbar size).
3. **Phase 3:** UI honesty badges in the web app + a one-click "export config for
   Windows" flow.
