package applier

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"time"
)

// Backend abstracts the registry and shell so the applier can run against the
// real Windows registry (registry_windows.go) or an in-memory mock everywhere
// else (registry_mock.go, used by tests and Linux/macOS development builds).
type Backend interface {
	// Read snapshots the current state of one registry entry.
	Read(path, name string) (BackupEntry, error)
	// Write sets a value (kind "dword" or "sz"), creating keys as needed.
	Write(path, name string, value any, kind string) error
	// Remove deletes a value, or the whole key when name is "" (default).
	Remove(path, name string) error
	// WindowsBuild returns the OS build number (0 if unknown).
	WindowsBuild() int
	// RestartExplorer restarts the shell so changes take effect.
	RestartExplorer() error
	// Platform describes the backend for reporting ("windows" or "mock").
	Platform() string
}

// BackupEntry records the pre-apply state of one registry entry.
type BackupEntry struct {
	Path    string `json:"path"`
	Name    string `json:"name"`
	Existed bool   `json:"existed"`
	Kind    string `json:"kind,omitempty"`
	Value   any    `json:"value,omitempty"`
}

// Backup is the on-disk backup file format (shared shape with the PowerShell
// applier's backups in spirit; not interchangeable files).
type Backup struct {
	CreatedUTC string        `json:"createdUtc"`
	Build      int           `json:"build"`
	Entries    []BackupEntry `json:"entries"`
}

// Report summarizes an apply run.
type Report struct {
	Applied           []Op   `json:"applied"`
	Skips             []Skip `json:"skips"`
	BackupPath        string `json:"backupPath,omitempty"`
	ExplorerRestarted bool   `json:"explorerRestarted"`
}

// BackupDir returns (and creates) the directory where backups are stored:
// %APPDATA%\StartAB\backups on Windows, the user config dir elsewhere.
func BackupDir() (string, error) {
	base, err := os.UserConfigDir()
	if err != nil {
		return "", err
	}
	dir := filepath.Join(base, "StartAB", "backups")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	return dir, nil
}

// Apply executes a plan: snapshot every target entry to a backup file, write
// the new values, and restart Explorer (unless noRestart).
func Apply(b Backend, plan Plan, noRestart bool) (Report, error) {
	report := Report{Skips: plan.Skips}
	if len(plan.Ops) == 0 {
		return report, nil
	}

	// Snapshot first — if any read fails we stop before touching anything.
	backup := Backup{CreatedUTC: time.Now().UTC().Format(time.RFC3339), Build: b.WindowsBuild()}
	for _, op := range plan.Ops {
		entry, err := b.Read(op.Path, op.Name)
		if err != nil {
			return report, fmt.Errorf("backup read %s: %w", op.Detail(), err)
		}
		backup.Entries = append(backup.Entries, entry)
	}
	dir, err := BackupDir()
	if err != nil {
		return report, fmt.Errorf("backup dir: %w", err)
	}
	backupPath := filepath.Join(dir, "startab-backup-"+time.Now().Format("20060102-150405")+".json")
	data, err := json.MarshalIndent(backup, "", "  ")
	if err != nil {
		return report, err
	}
	if err := os.WriteFile(backupPath, data, 0o644); err != nil {
		return report, fmt.Errorf("write backup: %w", err)
	}
	report.BackupPath = backupPath

	for _, op := range plan.Ops {
		var err error
		if op.Action == "set" {
			err = b.Write(op.Path, op.Name, op.Value, op.Kind)
		} else {
			err = b.Remove(op.Path, op.Name)
		}
		if err != nil {
			return report, fmt.Errorf("%s: %w (backup saved at %s)", op.Label, err, backupPath)
		}
		report.Applied = append(report.Applied, op)
	}

	if !noRestart {
		if err := b.RestartExplorer(); err != nil {
			return report, fmt.Errorf("explorer restart: %w (settings are applied; sign out and back in to see them)", err)
		}
		report.ExplorerRestarted = true
	}
	return report, nil
}

// Revert restores every entry recorded in a backup file.
func Revert(b Backend, backupPath string, noRestart bool) (int, error) {
	data, err := os.ReadFile(backupPath)
	if err != nil {
		return 0, err
	}
	var backup Backup
	if err := json.Unmarshal(data, &backup); err != nil {
		return 0, fmt.Errorf("parse backup: %w", err)
	}
	restored := 0
	for _, entry := range backup.Entries {
		if entry.Existed {
			// JSON round-trips dword values as float64.
			value := entry.Value
			if f, ok := value.(float64); ok && entry.Kind == "dword" {
				value = uint32(f)
			}
			err = b.Write(entry.Path, entry.Name, value, entry.Kind)
		} else {
			err = b.Remove(entry.Path, entry.Name)
		}
		if err != nil {
			return restored, fmt.Errorf("restore %s\\%s: %w", entry.Path, entry.Name, err)
		}
		restored++
	}
	if restored > 0 && !noRestart {
		if err := b.RestartExplorer(); err != nil {
			return restored, fmt.Errorf("explorer restart: %w", err)
		}
	}
	return restored, nil
}
