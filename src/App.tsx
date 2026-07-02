import { useState } from "react";
import { ApplyPanel } from "./components/ApplyPanel";
import { Preview } from "./components/Preview";
import { Sidebar, type SectionId } from "./components/Sidebar";
import { ConfigProvider } from "./state/ConfigContext";
import { About } from "./sections/About";
import { Appearance } from "./sections/Appearance";
import { Explorer } from "./sections/Explorer";
import { StartMenu } from "./sections/StartMenu";
import { Taskbar } from "./sections/Taskbar";
import { Welcome } from "./sections/Welcome";
import { WindowsTweaks } from "./sections/WindowsTweaks";

function SectionView({ section }: { section: SectionId }) {
  switch (section) {
    case "welcome":
      return <Welcome />;
    case "startMenu":
      return <StartMenu />;
    case "taskbar":
      return <Taskbar />;
    case "explorer":
      return <Explorer />;
    case "appearance":
      return <Appearance />;
    case "windowsTweaks":
      return <WindowsTweaks />;
    case "about":
      return <About />;
  }
}

export default function App() {
  const [section, setSection] = useState<SectionId>("welcome");

  return (
    <ConfigProvider>
      <div className="app">
        <Sidebar active={section} onChange={setSection} />
        <main className="content">
          <SectionView section={section} />
        </main>
        <aside className="rail">
          <ApplyPanel />
          <Preview />
        </aside>
      </div>
    </ConfigProvider>
  );
}
