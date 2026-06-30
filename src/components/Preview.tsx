import { useConfig } from "../state/ConfigContext";

/**
 * A miniature mock desktop that reacts live to the current configuration —
 * mirroring how StartAllBack applies changes to the real shell instantly.
 */
export function Preview() {
  const { config } = useConfig();
  const { taskbar, startMenu, appearance } = config;

  const dark = appearance.darkMode;
  const taskbarStyle: React.CSSProperties = {
    background: appearance.colorize
      ? appearance.accentColor
      : dark
        ? "#1f1f1f"
        : "#f3f3f3",
    opacity: appearance.translucentTaskbar ? 1 - taskbar.transparency / 200 : 1,
  };

  const barThickness =
    taskbar.size === "small" ? 28 : taskbar.size === "large" ? 56 : 40;

  const isVertical = taskbar.location === "left" || taskbar.location === "right";

  // A flex spacer on each side positions the icon group. A leading spacer
  // pushes icons away from the start edge (center/right); a trailing spacer
  // keeps them away from the system tray (left/center). The system tray
  // always stays pinned to the far end, as on a real taskbar.
  const leadingSpacer = taskbar.iconAlignment !== "left";
  const trailingSpacer = taskbar.iconAlignment !== "right";

  const taskbarEl = taskbar.enhancedClassic ? (
    <div
      className={
        "pv-taskbar pv-taskbar--" +
        taskbar.location +
        (isVertical ? " pv-taskbar--vertical" : "")
      }
      style={{
        ...taskbarStyle,
        [isVertical ? "width" : "height"]: barThickness,
      }}
    >
      {leadingSpacer && <div className="pv-spacer" />}
      <div className="pv-start" title="Start">⊞</div>
      {[1, 2, 3].map((i) => (
        <div key={i} className="pv-app">
          <span className="pv-app__icon" />
          {taskbar.showLabels && taskbar.combineButtons !== "always" && !isVertical && (
            <span className="pv-app__label">App {i}</span>
          )}
        </div>
      ))}
      {trailingSpacer && <div className="pv-spacer" />}
      {taskbar.showSystemTray && (
        <div className="pv-tray">
          <span>▲</span>
          <span>{taskbar.showClockSeconds ? "12:00:00" : "12:00"}</span>
        </div>
      )}
    </div>
  ) : null;

  return (
    <div className={"preview" + (dark ? " preview--dark" : "")}>
      <div className="preview__label">Live preview</div>
      <div
        className={
          "pv-desktop pv-desktop--bar-" + (taskbar.enhancedClassic ? taskbar.location : "none")
        }
      >
        {/* Start menu mock */}
        {startMenu.enabled && (
          <div
            className={
              "pv-startmenu pv-startmenu--" +
              startMenu.style +
              (startMenu.columns === "two" ? " pv-startmenu--two" : "")
            }
            style={{
              borderRadius: appearance.corners === "rounded" ? 10 : 2,
              opacity: appearance.translucentStartMenu ? 0.96 : 1,
            }}
          >
            <div className="pv-startmenu__col">
              {Array.from({ length: 6 }).map((_, i) => (
                <div className="pv-startmenu__item" key={i}>
                  <span
                    className="pv-startmenu__icon"
                    style={{
                      width: startMenu.iconSize === "large" ? 22 : startMenu.iconSize === "small" ? 12 : 16,
                      height: startMenu.iconSize === "large" ? 22 : startMenu.iconSize === "small" ? 12 : 16,
                    }}
                  />
                  <span className="pv-startmenu__text" />
                </div>
              ))}
            </div>
            {startMenu.columns === "two" && (
              <div className="pv-startmenu__col pv-startmenu__col--right">
                {startMenu.showUserPicture && <div className="pv-startmenu__user" />}
                {Array.from({ length: 5 }).map((_, i) => (
                  <div className="pv-startmenu__link" key={i} />
                ))}
              </div>
            )}
          </div>
        )}
        {taskbarEl}
      </div>
    </div>
  );
}
