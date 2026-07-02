export type SectionId =
  | "welcome"
  | "startMenu"
  | "taskbar"
  | "explorer"
  | "appearance"
  | "windowsTweaks"
  | "about";

const NAV: { id: SectionId; label: string; icon: string }[] = [
  { id: "welcome", label: "Welcome", icon: "👋" },
  { id: "startMenu", label: "Start menu", icon: "⊞" },
  { id: "taskbar", label: "Taskbar", icon: "▭" },
  { id: "explorer", label: "File Explorer", icon: "🗂" },
  { id: "appearance", label: "Appearance", icon: "🎨" },
  { id: "windowsTweaks", label: "Windows tweaks", icon: "🛠" },
  { id: "about", label: "About", icon: "ℹ" },
];

export function Sidebar({
  active,
  onChange,
}: {
  active: SectionId;
  onChange: (id: SectionId) => void;
}) {
  return (
    <nav className="sidebar" aria-label="Settings sections">
      <div className="sidebar__brand">
        <span className="sidebar__logo">⊞</span>
        <span className="sidebar__name">StartAB</span>
      </div>
      <ul className="sidebar__list">
        {NAV.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className={"navitem" + (active === item.id ? " navitem--active" : "")}
              aria-current={active === item.id ? "page" : undefined}
              onClick={() => onChange(item.id)}
            >
              <span className="navitem__icon" aria-hidden="true">
                {item.icon}
              </span>
              <span className="navitem__label">{item.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
