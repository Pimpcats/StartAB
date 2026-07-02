//go:build windows

package applier

import (
	"bytes"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"time"

	"golang.org/x/sys/windows/registry"
)

// NewBackend returns the real HKCU registry backend on Windows.
func NewBackend() Backend { return windowsBackend{} }

type windowsBackend struct{}

func (windowsBackend) Platform() string { return "windows" }

func (windowsBackend) Read(path, name string) (BackupEntry, error) {
	entry := BackupEntry{Path: path, Name: name}
	k, err := registry.OpenKey(registry.CURRENT_USER, path, registry.QUERY_VALUE)
	if err != nil {
		if errors.Is(err, registry.ErrNotExist) {
			return entry, nil // key absent -> entry did not exist
		}
		return entry, err
	}
	defer k.Close()

	if v, _, err := k.GetIntegerValue(name); err == nil {
		entry.Existed, entry.Kind, entry.Value = true, "dword", uint32(v)
		return entry, nil
	}
	if v, _, err := k.GetStringValue(name); err == nil {
		entry.Existed, entry.Kind, entry.Value = true, "sz", v
		return entry, nil
	}
	return entry, nil // value absent (or an exotic type we never write)
}

func (windowsBackend) Write(path, name string, value any, kind string) error {
	k, _, err := registry.CreateKey(registry.CURRENT_USER, path, registry.SET_VALUE)
	if err != nil {
		return err
	}
	defer k.Close()
	switch kind {
	case "dword":
		switch v := value.(type) {
		case uint32:
			return k.SetDWordValue(name, v)
		case float64: // JSON-decoded numbers
			return k.SetDWordValue(name, uint32(v))
		default:
			return fmt.Errorf("unsupported dword value %T", value)
		}
	case "sz":
		s, ok := value.(string)
		if !ok {
			return fmt.Errorf("unsupported sz value %T", value)
		}
		return k.SetStringValue(name, s)
	default:
		return fmt.Errorf("unsupported kind %q", kind)
	}
}

func (windowsBackend) Remove(path, name string) error {
	if name == "" {
		// Our only default-value entry is the classic-menu marker key; removing
		// the key is the documented way to turn the tweak off.
		err := registry.DeleteKey(registry.CURRENT_USER, path)
		if errors.Is(err, registry.ErrNotExist) {
			return nil
		}
		return err
	}
	k, err := registry.OpenKey(registry.CURRENT_USER, path, registry.SET_VALUE)
	if err != nil {
		if errors.Is(err, registry.ErrNotExist) {
			return nil
		}
		return err
	}
	defer k.Close()
	err = k.DeleteValue(name)
	if errors.Is(err, registry.ErrNotExist) {
		return nil
	}
	return err
}

func (windowsBackend) WindowsBuild() int {
	k, err := registry.OpenKey(registry.LOCAL_MACHINE, `SOFTWARE\Microsoft\Windows NT\CurrentVersion`, registry.QUERY_VALUE)
	if err != nil {
		return 0
	}
	defer k.Close()
	s, _, err := k.GetStringValue("CurrentBuildNumber")
	if err != nil {
		return 0
	}
	build, _ := strconv.Atoi(s)
	return build
}

func (windowsBackend) RestartExplorer() error {
	// Kill the shell, give the session a moment, then start it again only if
	// Windows didn't already relaunch it (winlogon usually does).
	_ = exec.Command("taskkill", "/F", "/IM", "explorer.exe").Run()
	time.Sleep(2 * time.Second)
	out, _ := exec.Command("tasklist", "/FI", "IMAGENAME eq explorer.exe", "/NH").Output()
	if bytes.Contains(out, []byte("explorer.exe")) {
		return nil
	}
	explorer := filepath.Join(os.Getenv("WINDIR"), "explorer.exe")
	return exec.Command(explorer).Start()
}
