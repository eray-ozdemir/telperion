package contract

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/api"
	"github.com/telperiontech/telperion/apps/switchyard/internal/decisions"
	"github.com/telperiontech/telperion/apps/switchyard/internal/estimate"
	"github.com/telperiontech/telperion/apps/switchyard/internal/jobs"
	"github.com/telperiontech/telperion/apps/switchyard/internal/machines"
	"github.com/telperiontech/telperion/apps/switchyard/internal/match"
	"github.com/telperiontech/telperion/apps/switchyard/internal/routing"
	"github.com/telperiontech/telperion/apps/switchyard/internal/store"
)

// estimating is a server with two machines of 4 slots and a day of history: a
// build takes 4 minutes on the desktop and 5 on the laptop.
func estimating(t *testing.T, desktopCPU int) (http.Handler, *store.Store, *routing.Keeper) {
	t.Helper()
	ctx, log, now := t.Context(), slog.New(slog.DiscardHandler), time.Now()
	st, err := store.Open(ctx, ":memory:")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	if _, err := st.WatchRepo(ctx, 1, "acme/app"); err != nil {
		t.Fatal(err)
	}
	var past []jobs.Job
	for i := range int64(10) {
		label, minutes := "desktop-box", 4
		if i%2 == 1 {
			label, minutes = "laptop-box", 5
		}
		start := now.Add(-time.Duration(i+2) * time.Hour)
		past = append(past, jobs.Job{ID: i + 1, RunID: i + 1, Attempt: 1, RepoID: 1, Workflow: "CI", Name: "build", Labels: []string{"self-hosted", label}, Runner: "r",
			Status: jobs.Completed, Conclusion: "success", Created: start.Add(-5 * time.Second), Started: start, Completed: start.Add(time.Duration(minutes) * time.Minute)})
	}
	if _, err := st.SaveJobs(ctx, past); err != nil {
		t.Fatal(err)
	}
	places := match.New([]match.Machine{{Name: "laptop", Labels: []string{"self-hosted", "laptop-box"}}, {Name: "desktop", Labels: []string{"self-hosted", "desktop-box"}}})
	board := jobs.NewBoard(places, nil, nil, now)
	reg := machines.New(machines.Options{Names: []string{"laptop", "desktop"}, Owns: places.Owns})
	for name, cpu := range map[string]int{"laptop": 5, "desktop": desktopCPU} {
		reg.Report(name, machines.Report{Power: machines.AC, Capacity: 4, Load: &machines.Load{CPU: cpu, Memory: machines.Memory{Used: 1, Total: 4}}})
	}
	estimator := estimate.New(estimate.Options{Past: st, Board: board, Views: reg.Views, Log: log})
	if err := estimator.Refresh(ctx); err != nil {
		t.Fatal(err)
	}
	keeper := routing.NewKeeper(st.SaveDecision, estimator, log)
	return api.NewInternal(api.InternalOptions{Registry: reg, Jobs: board, Decisions: &decisions.Log{}, Keep: keeper.Add, Estimator: estimator, Version: "test"}), st, keeper
}

// routeFor runs the action for one run and returns the target it chose.
func routeFor(t *testing.T, server, mode string, run int) string {
	dir := t.TempDir()
	target := func(name string) map[string]any {
		return map[string]any{"labels": []string{"self-hosted", name + "-box"},
			"status": map[string]any{"url": server + "/status/" + name + ".json", "max_age": 60, "free": ".capacity - .busy"}}
	}
	b, _ := json.Marshal(map[string]any{
		"fallback": "ubuntu-latest", "when_busy": "queue", "report_url": server + "/decisions",
		"targets":  map[string]any{"laptop": target("laptop"), "desktop": target("desktop")},
		"profiles": map[string]any{"default": []string{"desktop", "laptop"}},
		"estimate": map[string]any{"mode": mode, "url": server + "/estimate"},
	})
	config, output := filepath.Join(dir, "config.json"), filepath.Join(dir, "output")
	if err := os.WriteFile(config, b, 0o600); err != nil {
		t.Error(err)
		return ""
	}
	cmd := exec.Command("bash", filepath.Join(current, "src/route.sh"))
	cmd.Env = append(os.Environ(),
		"GITHUB_ACTIONS=", "GITHUB_STEP_SUMMARY=", "GITHUB_OUTPUT="+output, "GITHUB_API_URL="+github(t),
		"GITHUB_REPOSITORY_OWNER=acme", "GITHUB_REPOSITORY=acme/app", fmt.Sprintf("GITHUB_RUN_ID=%d", run),
		"GITHUB_WORKFLOW=CI", "GITHUB_JOB=route", "INPUT_JOB=build", "INPUT_CONFIG="+config, "INPUT_TOKEN=not-a-real-token",
		"RUNNER_ROUTE_ESTIMATE_TIMEOUT=30", "RUNNER_ROUTE_STATUS_TIMEOUT=30", "RUNNER_ROUTE_REPORT_TIMEOUT=30")
	log, err := cmd.CombinedOutput()
	out, _ := os.ReadFile(output)
	_, after, found := strings.Cut(string(out), "target=")
	if err != nil || !found {
		t.Errorf("%v:\n%s", err, log)
	}
	name, _, _ := strings.Cut(after, "\n")
	return name
}

// Eight jobs routed at the same moment fill both machines, although each of them
// sees two empty ones in the status.
func TestSimultaneousRoutes(t *testing.T) {
	skipOnWindows(t)
	internal, st, keeper := estimating(t, 5)
	server := httptest.NewServer(internal)
	defer server.Close()
	sent := map[string]int{}
	var mu sync.Mutex
	var all sync.WaitGroup
	for run := range 8 {
		all.Go(func() {
			target := routeFor(t, server.URL, "on", 100+run)
			mu.Lock()
			defer mu.Unlock()
			sent[target]++
		})
	}
	all.Wait()
	if sent["desktop"] < 3 || sent["laptop"] < 3 {
		t.Errorf("sent %v, want both machines used", sent)
	}
	kept := decidedIn(t, st, keeper)
	if len(kept) != 8 || kept[0].Answer == nil || kept[0].Estimate.Mode != decisions.On || kept[0].Workflow != "CI" {
		t.Errorf("%d kept: %+v", len(kept), kept)
	}
}

func TestShadowKeepsTheRules(t *testing.T) {
	skipOnWindows(t)
	internal, st, keeper := estimating(t, 95) // the first of the profile is overloaded
	server := httptest.NewServer(internal)
	defer server.Close()
	if got := routeFor(t, server.URL, "shadow", 1); got != "desktop" {
		t.Errorf("shadow sent the job to %s", got)
	}
	if got := routeFor(t, server.URL, "on", 2); got != "laptop" {
		t.Errorf("on sent the job to %s", got)
	}
	kept := decidedIn(t, st, keeper)
	if len(kept) != 2 || kept[0].Estimate.Rules != "desktop" || kept[0].Estimate.Choice != "laptop" {
		t.Errorf("kept %+v", kept)
	}
}

func decidedIn(t *testing.T, st *store.Store, keeper *routing.Keeper) (kept []store.Decided) {
	t.Helper()
	over, end := context.WithCancel(t.Context())
	end()
	keeper.Run(over) // writes what is queued
	if err := st.EachDecision(t.Context(), time.Time{}, func(d store.Decided) { kept = append(kept, d) }); err != nil {
		t.Fatal(err)
	}
	return kept
}
