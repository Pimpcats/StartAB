// Package applier turns a StartAB configuration (the JSON exported by the web
// UI) into per-user Windows registry operations, and applies or reverts them.
//
// The plan logic here mirrors tools/windows/Apply-StartAB.ps1 exactly: the two
// implementations share the same JSON contract and the same support matrix.
package applier

import "fmt"

// Registry key paths, relative to HKEY_CURRENT_USER.
const (
	keyAdvanced     = `Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced`
	keyCabinet      = `Software\Microsoft\Windows\CurrentVersion\Explorer\CabinetState`
	keyTaskbarDev   = `Software\Microsoft\Windows\CurrentVersion\Explorer\TaskbarDeveloperSettings`
	keyClassicMenu  = `Software\Classes\CLSID\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\InprocServer32`
	defaultValue    = "" // registry "(default)" value name
)

// Op is a desired end state for a single registry entry.
type Op struct {
	Setting string `json:"setting"` // dotted path in the StartAB config
	Label   string `json:"label"`   // human description of the effect
	Action  string `json:"action"`  // "set" | "remove"
	Path    string `json:"path"`    // key path relative to HKCU
	Name    string `json:"name"`    // value name; "" = the key's default value
	Value   any    `json:"value"`   // uint32 for dword, string for sz
	Kind    string `json:"kind"`    // "dword" | "sz"
}

// Detail renders the concrete registry change for display.
func (o Op) Detail() string {
	name := o.Name
	if name == "" {
		name = "(default)"
	}
	if o.Action == "remove" {
		return fmt.Sprintf(`delete HKCU\%s\%s`, o.Path, name)
	}
	return fmt.Sprintf(`HKCU\%s\%s = %v`, o.Path, name, o.Value)
}

// Skip records a setting that cannot be applied, and why.
type Skip struct {
	Setting string `json:"setting"`
	Reason  string `json:"reason"`
}

// Plan is the full set of operations and skips for one configuration.
type Plan struct {
	Ops   []Op   `json:"ops"`
	Skips []Skip `json:"skips"`
}

// cfg navigates a parsed JSON object by dotted path.
type cfg map[string]any

func (c cfg) get(dotted ...string) (any, bool) {
	var node any = map[string]any(c)
	for _, part := range dotted {
		m, ok := node.(map[string]any)
		if !ok {
			return nil, false
		}
		node, ok = m[part]
		if !ok {
			return nil, false
		}
	}
	return node, true
}

func (c cfg) str(section, field string) (string, bool) {
	v, ok := c.get(section, field)
	if !ok {
		return "", false
	}
	s, ok := v.(string)
	return s, ok
}

func (c cfg) boolean(section, field string) (bool, bool) {
	v, ok := c.get(section, field)
	if !ok {
		return false, false
	}
	b, ok := v.(bool)
	return b, ok
}

func (c cfg) number(section, field string) (float64, bool) {
	v, ok := c.get(section, field)
	if !ok {
		return 0, false
	}
	n, ok := v.(float64)
	return n, ok
}

func dword(b bool) uint32 {
	if b {
		return 1
	}
	return 0
}

func setOp(setting, label, path, name string, value uint32) Op {
	return Op{Setting: setting, Label: label, Action: "set", Path: path, Name: name, Value: value, Kind: "dword"}
}

// BuildPlan computes the registry operations for config on the given Windows
// build number. A build of 0 means "unknown" and is treated as a current
// Windows 11 (matching the PowerShell applier's dry-run behavior).
func BuildPlan(config map[string]any, build int) Plan {
	c := cfg(config)
	var p Plan
	add := func(op Op) { p.Ops = append(p.Ops, op) }
	skip := func(setting, reason string) { p.Skips = append(p.Skips, Skip{setting, reason}) }
	isWin10 := build > 0 && build < 22000

	// ---- Taskbar ----------------------------------------------------------
	if align, ok := c.str("taskbar", "iconAlignment"); ok {
		switch {
		case isWin10 && align != "left":
			skip("taskbar.iconAlignment="+align, "Windows 10 taskbar icons are always left-aligned; TaskbarAl exists only on Windows 11.")
		case align == "left":
			add(setOp("taskbar.iconAlignment", "Align taskbar icons left", keyAdvanced, "TaskbarAl", 0))
		case align == "center":
			add(setOp("taskbar.iconAlignment", "Center taskbar icons", keyAdvanced, "TaskbarAl", 1))
		case align == "right":
			skip("taskbar.iconAlignment=right", "Windows has no right alignment; applying is impossible even with injection.")
		default:
			skip("taskbar.iconAlignment="+align, "Unknown value.")
		}
	}

	if seconds, ok := c.boolean("taskbar", "showClockSeconds"); ok {
		if build >= 22621 || build == 0 {
			add(setOp("taskbar.showClockSeconds", "Show seconds in the system clock", keyAdvanced, "ShowSecondsInSystemClock", dword(seconds)))
		} else {
			skip("taskbar.showClockSeconds", fmt.Sprintf("Requires Windows 11 22H2 (build 22621); this system is build %d.", build))
		}
	}

	if combine, ok := c.str("taskbar", "combineButtons"); ok {
		if build >= 22631 || isWin10 || build == 0 {
			levels := map[string]uint32{"always": 0, "whenFull": 1, "never": 2}
			if level, known := levels[combine]; known {
				add(setOp("taskbar.combineButtons", "Combine taskbar buttons: "+combine, keyAdvanced, "TaskbarGlomLevel", level))
			} else {
				skip("taskbar.combineButtons="+combine, "Unknown value.")
			}
		} else {
			skip("taskbar.combineButtons", fmt.Sprintf("Not supported on Windows 11 before 23H2 (build 22631); this system is build %d.", build))
		}
	}

	if all, ok := c.boolean("taskbar", "showOnAllDisplays"); ok {
		add(setOp("taskbar.showOnAllDisplays", "Show taskbar on all displays", keyAdvanced, "MMTaskbarEnabled", dword(all)))
	}

	if loc, ok := c.str("taskbar", "location"); ok && loc != "bottom" {
		if isWin10 {
			skip("taskbar.location="+loc, "On Windows 10 move the taskbar natively: Settings > Personalization > Taskbar > Taskbar location on screen.")
		} else {
			skip("taskbar.location="+loc, "Windows 11 removed taskbar repositioning; only shell injection (e.g. real StartAllBack) can do this.")
		}
	}
	if transp, ok := c.number("taskbar", "transparency"); ok && transp > 0 {
		skip("taskbar.transparency", "Taskbar transparency requires shell injection; no supported registry setting exists.")
	}
	if size, ok := c.str("taskbar", "size"); ok && size != "medium" {
		skip("taskbar.size="+size, "TaskbarSi was removed by Microsoft in 22H2; taskbar sizing needs injection on current builds.")
	}

	// ---- Start menu -------------------------------------------------------
	if style, ok := c.str("startMenu", "style"); ok && style != "proper11" {
		skip("startMenu.style="+style, "Classic Start menu styles require shell injection.")
	}
	if track, ok := c.boolean("startMenu", "showFrequentlyUsed"); ok {
		add(setOp("startMenu.showFrequentlyUsed", "Track most-used apps for Start", keyAdvanced, "Start_TrackProgs", dword(track)))
	}
	if docs, ok := c.boolean("startMenu", "showRecentFiles"); ok {
		add(setOp("startMenu.showRecentFiles", "Show recent files in Start and jump lists", keyAdvanced, "Start_TrackDocs", dword(docs)))
	}
	if recent, ok := c.boolean("startMenu", "showRecentlyAdded"); ok && (build >= 22621 || build == 0) {
		// Start_Layout: 0 default, 1 more pins, 2 more recommendations.
		layout := uint32(1)
		if recent {
			layout = 0
		}
		add(setOp("startMenu.showRecentlyAdded", "Start layout (more recommendations when on, more pins when off)", keyAdvanced, "Start_Layout", layout))
	}

	// ---- File Explorer ----------------------------------------------------
	if classic, ok := c.boolean("explorer", "classicContextMenu"); ok {
		if build >= 22000 || build == 0 {
			if classic {
				add(Op{
					Setting: "explorer.classicContextMenu",
					Label:   "Restore the classic (Windows 10) right-click menu",
					Action:  "set", Path: keyClassicMenu, Name: defaultValue, Value: "", Kind: "sz",
				})
			} else {
				add(Op{
					Setting: "explorer.classicContextMenu",
					Label:   "Use the Windows 11 right-click menu",
					Action:  "remove", Path: keyClassicMenu, Name: defaultValue,
				})
			}
		} else {
			skip("explorer.classicContextMenu", "Windows 10 already uses the classic menu; nothing to change.")
		}
	}
	if all, ok := c.boolean("explorer", "showAllFolders"); ok {
		add(setOp("explorer.showAllFolders", "Navigation pane: show all folders", keyAdvanced, "NavPaneShowAllFolders", dword(all)))
	}
	if expand, ok := c.boolean("explorer", "expandToCurrentFolder"); ok {
		add(setOp("explorer.expandToCurrentFolder", "Navigation pane: expand to current folder", keyAdvanced, "NavPaneExpandToCurrentFolder", dword(expand)))
	}
	if ribbon, ok := c.boolean("explorer", "classicRibbon"); ok && ribbon && (build >= 22000 || build == 0) {
		skip("explorer.classicRibbon", "The classic ribbon requires shell injection on Windows 11.")
	}
	if corners, ok := c.boolean("explorer", "disableRoundedCorners"); ok && corners {
		skip("explorer.disableRoundedCorners", "Square window corners require DWM hooking; no supported setting exists.")
	}

	// ---- Windows tweaks (fully supported extras) --------------------------
	if ext, ok := c.boolean("windowsTweaks", "showFileExtensions"); ok {
		add(setOp("windowsTweaks.showFileExtensions", "Show file name extensions", keyAdvanced, "HideFileExt", dword(!ext)))
	}
	if hidden, ok := c.boolean("windowsTweaks", "showHiddenFiles"); ok {
		v := uint32(2)
		if hidden {
			v = 1
		}
		add(setOp("windowsTweaks.showHiddenFiles", "Show hidden files and folders", keyAdvanced, "Hidden", v))
	}
	if launch, ok := c.boolean("windowsTweaks", "launchToThisPC"); ok {
		v := uint32(2)
		if launch {
			v = 1
		}
		add(setOp("windowsTweaks.launchToThisPC", "Open File Explorer to This PC", keyAdvanced, "LaunchTo", v))
	}
	if full, ok := c.boolean("windowsTweaks", "fullPathInTitleBar"); ok {
		add(setOp("windowsTweaks.fullPathInTitleBar", "Show full path in Explorer title bar", keyCabinet, "FullPath", dword(full)))
	}
	if end, ok := c.boolean("windowsTweaks", "endTaskOnTaskbar"); ok {
		if build >= 22621 || build == 0 {
			add(setOp("windowsTweaks.endTaskOnTaskbar", `Add "End task" to taskbar right-click`, keyTaskbarDev, "TaskbarEndTask", dword(end)))
		} else {
			skip("windowsTweaks.endTaskOnTaskbar", fmt.Sprintf("Requires Windows 11 22H2+ (build 22621); this system is build %d.", build))
		}
	}

	return p
}
