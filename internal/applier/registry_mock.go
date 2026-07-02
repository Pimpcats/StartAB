//go:build !windows

package applier

import (
	"os"
	"strconv"
	"sync"
)

// NewBackend returns an in-memory mock registry on non-Windows platforms.
// It exists so the whole pipeline (plan -> backup -> apply -> revert) can be
// developed and end-to-end tested on Linux/macOS; the shipped Windows binary
// compiles registry_windows.go instead. STARTAB_FORCE_BUILD overrides the
// simulated Windows build number (default 22631, i.e. Windows 11 23H2).
func NewBackend() Backend { return &mockBackend{values: map[string]map[string]BackupEntry{}} }

type mockBackend struct {
	mu     sync.Mutex
	values map[string]map[string]BackupEntry
}

func (m *mockBackend) Platform() string { return "mock" }

func (m *mockBackend) Read(path, name string) (BackupEntry, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if key, ok := m.values[path]; ok {
		if entry, ok := key[name]; ok {
			return entry, nil
		}
	}
	return BackupEntry{Path: path, Name: name}, nil
}

func (m *mockBackend) Write(path, name string, value any, kind string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if _, ok := m.values[path]; !ok {
		m.values[path] = map[string]BackupEntry{}
	}
	m.values[path][name] = BackupEntry{Path: path, Name: name, Existed: true, Kind: kind, Value: value}
	return nil
}

func (m *mockBackend) Remove(path, name string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if name == "" {
		delete(m.values, path)
		return nil
	}
	if key, ok := m.values[path]; ok {
		delete(key, name)
	}
	return nil
}

func (m *mockBackend) WindowsBuild() int {
	if s := os.Getenv("STARTAB_FORCE_BUILD"); s != "" {
		if build, err := strconv.Atoi(s); err == nil {
			return build
		}
	}
	return 22631
}

func (m *mockBackend) RestartExplorer() error { return nil }
