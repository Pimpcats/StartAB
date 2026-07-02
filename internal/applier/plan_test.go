package applier

import (
	"encoding/json"
	"strings"
	"testing"
)

const fullConfig = `{
  "startMenu": {"enabled": true, "style": "remastered7", "showRecentlyAdded": true,
    "showFrequentlyUsed": true, "showRecentFiles": true},
  "taskbar": {"location": "top", "combineButtons": "never", "iconAlignment": "center",
    "size": "small", "showOnAllDisplays": true, "showClockSeconds": true, "transparency": 20},
  "explorer": {"classicRibbon": true, "classicContextMenu": true, "showAllFolders": true,
    "expandToCurrentFolder": true, "disableRoundedCorners": true},
  "windowsTweaks": {"showFileExtensions": true, "showHiddenFiles": true, "launchToThisPC": true,
    "fullPathInTitleBar": true, "endTaskOnTaskbar": true}
}`

func parse(t *testing.T, raw string) map[string]any {
	t.Helper()
	var m map[string]any
	if err := json.Unmarshal([]byte(raw), &m); err != nil {
		t.Fatal(err)
	}
	return m
}

func opSettings(p Plan) map[string]Op {
	m := map[string]Op{}
	for _, op := range p.Ops {
		m[op.Setting] = op
	}
	return m
}

func skipSettings(p Plan) map[string]string {
	m := map[string]string{}
	for _, s := range p.Skips {
		m[s.Setting] = s.Reason
	}
	return m
}

// Mirrors the PowerShell dry run on Windows 11 23H2: 14 ops + 7 skips became
// 15/6 after the End-task guard fix; keep parity with Apply-StartAB.ps1.
func TestPlanWin11_23H2(t *testing.T) {
	p := BuildPlan(parse(t, fullConfig), 22631)

	ops := opSettings(p)
	for _, want := range []string{
		"taskbar.iconAlignment", "taskbar.showClockSeconds", "taskbar.combineButtons",
		"taskbar.showOnAllDisplays", "startMenu.showFrequentlyUsed", "startMenu.showRecentFiles",
		"startMenu.showRecentlyAdded", "explorer.classicContextMenu", "explorer.showAllFolders",
		"explorer.expandToCurrentFolder", "windowsTweaks.showFileExtensions",
		"windowsTweaks.showHiddenFiles", "windowsTweaks.launchToThisPC",
		"windowsTweaks.fullPathInTitleBar", "windowsTweaks.endTaskOnTaskbar",
	} {
		if _, ok := ops[want]; !ok {
			t.Errorf("missing op %s", want)
		}
	}
	if len(p.Ops) != 15 {
		t.Errorf("want 15 ops, got %d", len(p.Ops))
	}

	skips := skipSettings(p)
	for _, want := range []string{
		"taskbar.location=top", "taskbar.transparency", "taskbar.size=small",
		"startMenu.style=remastered7", "explorer.classicRibbon", "explorer.disableRoundedCorners",
	} {
		if _, ok := skips[want]; !ok {
			t.Errorf("missing skip %s", want)
		}
	}
	if len(p.Skips) != 6 {
		t.Errorf("want 6 skips, got %d", len(p.Skips))
	}

	if v := ops["taskbar.iconAlignment"].Value; v != uint32(1) {
		t.Errorf("center alignment should write TaskbarAl=1, got %v", v)
	}
	if v := ops["taskbar.combineButtons"].Value; v != uint32(2) {
		t.Errorf("never-combine should write TaskbarGlomLevel=2, got %v", v)
	}
	if op := ops["explorer.classicContextMenu"]; op.Action != "set" || op.Kind != "sz" {
		t.Errorf("classic menu on should set the sz default value, got %+v", op)
	}
}

func TestPlanWin10Guards(t *testing.T) {
	p := BuildPlan(parse(t, fullConfig), 19045)
	skips := skipSettings(p)

	if reason, ok := skips["taskbar.iconAlignment=center"]; !ok || !strings.Contains(reason, "Windows 10") {
		t.Errorf("center alignment must skip on Win10, got %q", reason)
	}
	if _, ok := skips["taskbar.showClockSeconds"]; !ok {
		t.Error("clock seconds must skip on Win10")
	}
	if reason := skips["taskbar.location=top"]; !strings.Contains(reason, "Settings > Personalization") {
		t.Errorf("Win10 location skip should point at native Settings, got %q", reason)
	}
	if _, ok := skips["explorer.classicContextMenu"]; !ok {
		t.Error("classic context menu is a no-op on Win10 and must be reported as such")
	}
	ops := opSettings(p)
	if _, ok := ops["taskbar.combineButtons"]; !ok {
		t.Error("combine buttons is native on Win10 and must apply")
	}
}

func TestPlanRightAlignmentAlwaysSkips(t *testing.T) {
	cfg := parse(t, `{"taskbar": {"iconAlignment": "right"}}`)
	for _, build := range []int{19045, 22631, 26100} {
		p := BuildPlan(cfg, build)
		if len(p.Ops) != 0 {
			t.Errorf("build %d: right alignment must never produce ops", build)
		}
	}
}

func TestPlanClassicMenuOff(t *testing.T) {
	p := BuildPlan(parse(t, `{"explorer": {"classicContextMenu": false}}`), 22631)
	if len(p.Ops) != 1 || p.Ops[0].Action != "remove" {
		t.Fatalf("classic menu off must remove the marker key, got %+v", p.Ops)
	}
}

func TestApplyBackupRevertRoundTrip(t *testing.T) {
	t.Setenv("STARTAB_FORCE_BUILD", "22631")
	// Use a temp config dir so BackupDir writes under the test sandbox.
	t.Setenv("XDG_CONFIG_HOME", t.TempDir())

	b := NewBackend()
	// Seed one pre-existing value so revert has both branches to exercise.
	if err := b.Write(keyAdvanced, "HideFileExt", uint32(1), "dword"); err != nil {
		t.Fatal(err)
	}

	plan := BuildPlan(parse(t, fullConfig), 22631)
	report, err := Apply(b, plan, true)
	if err != nil {
		t.Fatal(err)
	}
	if len(report.Applied) != len(plan.Ops) {
		t.Fatalf("applied %d of %d ops", len(report.Applied), len(plan.Ops))
	}
	entry, _ := b.Read(keyAdvanced, "HideFileExt")
	if entry.Value != uint32(0) {
		t.Fatalf("apply should flip HideFileExt to 0, got %v", entry.Value)
	}

	restored, err := Revert(b, report.BackupPath, true)
	if err != nil {
		t.Fatal(err)
	}
	if restored != len(plan.Ops) {
		t.Fatalf("restored %d of %d entries", restored, len(plan.Ops))
	}
	entry, _ = b.Read(keyAdvanced, "HideFileExt")
	if v, ok := entry.Value.(uint32); !ok || v != 1 {
		t.Fatalf("revert should restore HideFileExt=1, got %v", entry.Value)
	}
	entry, _ = b.Read(keyAdvanced, "TaskbarAl")
	if entry.Existed {
		t.Fatal("revert should remove TaskbarAl (did not exist before apply)")
	}
}
