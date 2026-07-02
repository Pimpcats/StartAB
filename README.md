# StartAB

A faithful, cross-platform recreation of the **StartAllBack** configuration
panel, built as a web app. It reproduces the settings experience for
customizing the Start menu, taskbar, File Explorer, and overall appearance —
with a live preview that updates as you change settings.

> StartAB is an independent, educational re-creation of the StartAllBack
> *configuration UI*. It is not affiliated with, endorsed by, or connected to
> StartAllBack or its developers, and it does not modify the Windows shell.

## Features

- **Welcome** — one-click theme presets (Proper11, Kinda10, Remastered7) that
  configure several settings at once, just like StartAllBack.
- **Start menu** — classic menu toggle, visual style, icon size, one/two-column
  layout, compact mode, and content options (recently added, frequently used,
  recent files, user picture, newly-installed highlighting).
- **Taskbar** — enhanced classic taskbar, screen location (bottom/top/left/right),
  size, icon alignment (left/center/right), button combining, labels,
  multi-display, system tray,
  clock seconds, and transparency.
- **File Explorer** — classic ribbon, classic context menu, classic search box,
  details pane, navigation-pane options, and corner styling.
- **Appearance** — translucency, dynamic transparency, colorize + accent color,
  dark mode, and window corner shape.
- **Windows tweaks** — quality-of-life settings (file extensions, hidden files,
  open to This PC, full path in title bar, taskbar "End task") that the applier
  below can genuinely turn on.
- **Live preview** — a miniature mock desktop that reflects your settings.
- **Persistence** — all settings are saved to `localStorage` and can be exported
  as JSON or reset to defaults from the About page.

## Applying settings to a real Windows desktop

Every setting in the UI is badged **Windows** (really applies) or **Preview
only** (impossible without shell injection). Two ways to apply the supported
subset — both per-user, **no admin rights**, with automatic backups and
one-command revert:

### Desktop app (recommended)

`StartAB-Setup.exe` is a standard Windows installer (per-user, no UAC prompt):
Start menu shortcut, entry in Settings → Apps, uninstaller. The installed
`StartAB.exe` is a single Go binary that embeds this UI — double-click it, the
app opens in your browser with an **Apply now** panel that previews the exact
registry changes, applies them, and can revert from any backup.

Build both from Linux/macOS with `scripts/build-windows.sh` (needs Go, npm, and
`makensis`). CLI use: `StartAB.exe apply -config startab-config.json -dry-run`,
`StartAB.exe revert -backup <file>`.

### PowerShell script

[`tools/windows/Apply-StartAB.ps1`](tools/windows/Apply-StartAB.ps1) consumes
the JSON exported from the About page — same support matrix, no install at all.
See [`tools/windows/README.md`](tools/windows/README.md) for usage and
[`docs/windows-applier-scope.md`](docs/windows-applier-scope.md) for what's
supported and why.

## Getting started

No administrator/root privileges are required — everything installs and runs at
the user level (project-local `npm install`, no global packages, dev server on a
non-privileged port).

```bash
npm install
npm run dev      # start the dev server
npm run build    # type-check + production build
npm run preview  # preview the production build
```

Then open the printed local URL in your browser.

## Tech stack

React 18 + TypeScript + Vite. No backend — configuration is a plain JSON model
(`src/state/config.ts`) persisted client-side.

## Project structure

```
src/
  state/
    config.ts          # typed settings model, defaults, persistence, theme presets
    ConfigContext.tsx  # React context + hook for reading/updating settings
  components/
    controls.tsx       # reusable Toggle / Dropdown / Segmented / Slider / Color
    Sidebar.tsx        # left navigation
    Preview.tsx        # live mock-desktop preview
  sections/            # one file per settings section
    Welcome.tsx  StartMenu.tsx  Taskbar.tsx  Explorer.tsx  Appearance.tsx
    WindowsTweaks.tsx  About.tsx
  App.tsx              # layout + section routing
  main.tsx             # entry point
cmd/startab/           # desktop app entry point (Go)
internal/
  applier/             # config -> registry plan, backup/apply/revert
                       #   registry_windows.go (real) / registry_mock.go (dev)
  server/              # localhost server with the UI embedded
installer/startab.nsi  # NSIS setup wizard (per-user, no admin)
scripts/build-windows.sh  # builds StartAB.exe + StartAB-Setup.exe from Linux
tools/
  windows/
    Apply-StartAB.ps1  # applies exported config to Windows (HKCU, no admin)
    README.md          # applier usage, backups, revert
```
