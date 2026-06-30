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
- **Live preview** — a miniature mock desktop that reflects your settings.
- **Persistence** — all settings are saved to `localStorage` and can be exported
  as JSON or reset to defaults from the About page.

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
    Welcome.tsx  StartMenu.tsx  Taskbar.tsx  Explorer.tsx  Appearance.tsx  About.tsx
  App.tsx              # layout + section routing
  main.tsx             # entry point
```
