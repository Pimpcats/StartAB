// StartAB desktop app: double-clicking the exe serves the bundled UI on
// localhost and opens it in the default browser; the UI's Apply button writes
// the supported settings to the per-user registry (no admin).
//
// CLI (mainly for scripting; the Windows build is a GUI-subsystem binary, so
// run it from a console via `startab.exe <cmd> | more` if you need output):
//
//	startab                    serve the UI and open the browser
//	startab apply  -config F   [-dry-run] [-no-restart]
//	startab revert -backup F   [-no-restart]
//	startab version
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"os"
	"path/filepath"

	"github.com/pimpcats/startab/internal/applier"
	"github.com/pimpcats/startab/internal/server"
)

const version = "0.2.0"

func main() {
	// A GUI-subsystem exe has no console; keep a log file for diagnostics.
	if dir, err := os.UserConfigDir(); err == nil {
		logDir := filepath.Join(dir, "StartAB")
		if err := os.MkdirAll(logDir, 0o755); err == nil {
			if f, err := os.OpenFile(filepath.Join(logDir, "startab.log"),
				os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644); err == nil {
				log.SetOutput(f)
			}
		}
	}

	if len(os.Args) < 2 {
		if err := server.Run(version, true); err != nil {
			log.Fatal(err)
		}
		return
	}

	switch os.Args[1] {
	case "serve": // like the default, but optionally without opening a browser
		fs := flag.NewFlagSet("serve", flag.ExitOnError)
		noBrowser := fs.Bool("no-browser", false, "do not open the browser")
		_ = fs.Parse(os.Args[2:])
		if err := server.Run(version, !*noBrowser); err != nil {
			log.Fatal(err)
		}

	case "apply":
		fs := flag.NewFlagSet("apply", flag.ExitOnError)
		configPath := fs.String("config", "startab-config.json", "path to the exported StartAB config")
		dryRun := fs.Bool("dry-run", false, "show the plan without writing")
		noRestart := fs.Bool("no-restart", false, "skip the Explorer restart")
		_ = fs.Parse(os.Args[2:])

		data, err := os.ReadFile(*configPath)
		fatalIf(err)
		var config map[string]any
		fatalIf(json.Unmarshal(data, &config))

		backend := applier.NewBackend()
		plan := applier.BuildPlan(config, backend.WindowsBuild())

		fmt.Printf("Planned changes (%d):\n", len(plan.Ops))
		for _, op := range plan.Ops {
			fmt.Printf("  [%s] %s\n        %s\n", op.Setting, op.Label, op.Detail())
		}
		if len(plan.Skips) > 0 {
			fmt.Printf("Skipped (%d):\n", len(plan.Skips))
			for _, s := range plan.Skips {
				fmt.Printf("  [%s] %s\n", s.Setting, s.Reason)
			}
		}
		if *dryRun {
			fmt.Println("Dry run complete; nothing was written.")
			return
		}
		report, err := applier.Apply(backend, plan, *noRestart)
		if report.BackupPath != "" {
			fmt.Println("Backup written:", report.BackupPath)
		}
		fatalIf(err)
		fmt.Printf("Applied %d change(s).\n", len(report.Applied))

	case "revert":
		fs := flag.NewFlagSet("revert", flag.ExitOnError)
		backupPath := fs.String("backup", "", "path to a startab-backup-*.json file")
		noRestart := fs.Bool("no-restart", false, "skip the Explorer restart")
		_ = fs.Parse(os.Args[2:])
		if *backupPath == "" {
			fatalIf(fmt.Errorf("revert requires -backup <file>"))
		}
		restored, err := applier.Revert(applier.NewBackend(), *backupPath, *noRestart)
		fatalIf(err)
		fmt.Printf("Restored %d registry entr%s.\n", restored, plural(restored, "y", "ies"))

	case "version":
		fmt.Println("StartAB", version)

	default:
		fatalIf(fmt.Errorf("unknown command %q (expected serve, apply, revert, or version)", os.Args[1]))
	}
}

func plural(n int, one, many string) string {
	if n == 1 {
		return one
	}
	return many
}

func fatalIf(err error) {
	if err != nil {
		fmt.Fprintln(os.Stderr, "error:", err)
		log.Print(err)
		os.Exit(1)
	}
}
