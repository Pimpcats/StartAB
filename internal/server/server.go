// Package server hosts the embedded StartAB UI on localhost and exposes the
// applier over a small JSON API, so the desktop app is a single executable:
// double-click -> browser opens -> configure -> Apply.
package server

import (
	"crypto/rand"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log"
	"net"
	"net/http"
	"os/exec"
	"runtime"
	"strings"

	"github.com/pimpcats/startab/internal/applier"
)

//go:embed ui.html
var uiHTML string

// tokenPlaceholder is injected into the served page; the UI sends it back in
// the X-StartAB-Token header. This blocks cross-site requests from web pages
// (their preflighted POSTs can't carry the token) — only the page we served
// can call the API.
func newToken() string {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	return hex.EncodeToString(b)
}

// Run starts the server on a random loopback port, opens the browser, and
// blocks forever. version is reported by /api/ping.
func Run(version string, openBrowser bool) error {
	backend := applier.NewBackend()
	token := newToken()

	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return err
	}
	url := fmt.Sprintf("http://%s/", listener.Addr())

	mux := http.NewServeMux()

	page := strings.Replace(uiHTML, "</head>",
		"<script>window.__STARTAB_TOKEN__="+jsonString(token)+";</script></head>", 1)
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		fmt.Fprint(w, page)
	})

	authed := func(handler func(w http.ResponseWriter, r *http.Request)) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			if r.Method != http.MethodPost {
				http.Error(w, "POST only", http.StatusMethodNotAllowed)
				return
			}
			if r.Header.Get("X-StartAB-Token") != token {
				http.Error(w, "bad token", http.StatusForbidden)
				return
			}
			handler(w, r)
		}
	}

	mux.HandleFunc("/api/ping", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, map[string]any{
			"ok":       true,
			"version":  version,
			"platform": backend.Platform(),
			"build":    backend.WindowsBuild(),
		})
	})

	type planRequest struct {
		Config map[string]any `json:"config"`
	}
	mux.HandleFunc("/api/plan", authed(func(w http.ResponseWriter, r *http.Request) {
		var req planRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Config == nil {
			http.Error(w, "bad config", http.StatusBadRequest)
			return
		}
		plan := applier.BuildPlan(req.Config, backend.WindowsBuild())
		writeJSON(w, planView(plan))
	}))

	type applyRequest struct {
		Config    map[string]any `json:"config"`
		NoRestart bool           `json:"noRestart"`
	}
	mux.HandleFunc("/api/apply", authed(func(w http.ResponseWriter, r *http.Request) {
		var req applyRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Config == nil {
			http.Error(w, "bad config", http.StatusBadRequest)
			return
		}
		plan := applier.BuildPlan(req.Config, backend.WindowsBuild())
		report, err := applier.Apply(backend, plan, req.NoRestart)
		if err != nil {
			writeJSON(w, map[string]any{"error": err.Error(), "backupPath": report.BackupPath})
			return
		}
		writeJSON(w, map[string]any{
			"applied":           labelsOf(report.Applied),
			"skips":             report.Skips,
			"backupPath":        report.BackupPath,
			"explorerRestarted": report.ExplorerRestarted,
		})
	}))

	type revertRequest struct {
		BackupPath string `json:"backupPath"`
	}
	mux.HandleFunc("/api/revert", authed(func(w http.ResponseWriter, r *http.Request) {
		var req revertRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.BackupPath == "" {
			http.Error(w, "bad request", http.StatusBadRequest)
			return
		}
		restored, err := applier.Revert(backend, req.BackupPath, false)
		if err != nil {
			writeJSON(w, map[string]any{"error": err.Error(), "restored": restored})
			return
		}
		writeJSON(w, map[string]any{"restored": restored})
	}))

	log.Printf("StartAB %s serving %s (backend: %s)", version, url, backend.Platform())
	if openBrowser {
		launchBrowser(url)
	}
	return http.Serve(listener, mux)
}

func planView(plan applier.Plan) map[string]any {
	type opView struct {
		Setting string `json:"setting"`
		Label   string `json:"label"`
		Detail  string `json:"detail"`
	}
	ops := make([]opView, 0, len(plan.Ops))
	for _, op := range plan.Ops {
		ops = append(ops, opView{op.Setting, op.Label, op.Detail()})
	}
	skips := plan.Skips
	if skips == nil {
		skips = []applier.Skip{}
	}
	return map[string]any{"ops": ops, "skips": skips}
}

func labelsOf(ops []applier.Op) []string {
	labels := make([]string, 0, len(ops))
	for _, op := range ops {
		labels = append(labels, op.Label)
	}
	return labels
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(v)
}

func jsonString(s string) string {
	b, _ := json.Marshal(s)
	return string(b)
}

func launchBrowser(url string) {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	case "darwin":
		cmd = exec.Command("open", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	if err := cmd.Start(); err != nil {
		log.Printf("could not open browser automatically: %v — open %s yourself", err, url)
	}
}
