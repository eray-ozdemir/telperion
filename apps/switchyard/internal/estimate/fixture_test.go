package estimate

import (
	"context"
	"log/slog"
	"testing"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/decisions"
	"github.com/telperiontech/telperion/apps/switchyard/internal/jobs"
	"github.com/telperiontech/telperion/apps/switchyard/internal/machines"
	"github.com/telperiontech/telperion/apps/switchyard/internal/match"
	"github.com/telperiontech/telperion/apps/switchyard/internal/store"
)

var t0 = time.Date(2026, 1, 20, 12, 0, 0, 0, time.UTC)

const gib = 1 << 30

// The runners' labels, by candidate name.
var runners = map[string][]string{
	"desktop": {"self-hosted", "desktop-box"}, "laptop": {"self-hosted", "laptop-box"}, "hosted": {"ubuntu-latest"}, "nobody": {"self-hosted", "gpu"},
}

var places = match.New([]match.Machine{
	{Name: "desktop", Labels: runners["desktop"]}, {Name: "laptop", Labels: runners["laptop"]},
	{Name: "router", Labels: []string{"self-hosted", "router"}, Router: true},
})

// world is a made-up history and present.
type world struct {
	t       *testing.T
	ran     []jobs.Job
	loads   map[string][]store.LoadAt
	decided []store.Decided
	views   []machines.View
	board   *jobs.Board
	now     time.Time
	*Estimator
	id int64
}

func newWorld(t *testing.T) *world {
	w := &world{t: t, loads: map[string][]store.LoadAt{}, now: t0, board: jobs.NewBoard(places, nil, nil, t0)}
	w.views = []machines.View{machine("desktop", 0, 8, 10), machine("laptop", 0, 4, 10)}
	w.Estimator = New(Options{Past: w, Board: w.board, Views: func() []machines.View { return w.views }, Log: slog.New(slog.DiscardHandler), Now: func() time.Time { return w.now }})
	return w
}

func machine(name string, busy, capacity, cpu int) machines.View {
	return machines.View{Name: name, Presence: machines.Online, Busy: busy, Capacity: capacity,
		Load: &machines.Load{CPU: cpu, Memory: machines.Memory{Used: 8 * gib, Total: 64 * gib}}}
}

func (w *world) EachRan(_ context.Context, _ time.Time, do func(jobs.Job)) error {
	for _, j := range w.ran {
		do(j)
	}
	return nil
}

func (w *world) EachLoad(_ context.Context, _ time.Time, do func(string, store.LoadAt)) error {
	for name, loads := range w.loads {
		for _, l := range loads {
			do(name, l)
		}
	}
	return nil
}

func (w *world) EachDecision(_ context.Context, _ time.Time, do func(store.Decided)) error {
	for _, d := range w.decided {
		do(d)
	}
	return nil
}

func (w *world) job(name, at string, created time.Time) jobs.Job {
	w.id++
	return jobs.Job{ID: w.id, RunID: w.id, Attempt: 1, Repo: "acme/app", Workflow: "CI", Name: name, Labels: runners[at], Status: jobs.Queued, Created: created}
}

// past adds a finished run of a job per duration, two hours apart, the last one ending
// two hours ago, begun under the given CPU load, after a wait of 5 s.
func (w *world) past(name, at string, cpu int, minutes ...float64) {
	for i, m := range minutes {
		start := w.now.Add(-2 * time.Hour * time.Duration(len(minutes)-i))
		j := w.job(name, at, start.Add(-5*time.Second))
		j.Started, j.Completed = start, start.Add(time.Duration(m*float64(time.Minute)))
		j.Status, j.Conclusion, j.Runner = jobs.Completed, "success", "r"
		if at == "hosted" {
			j.Group = "GitHub Actions"
		}
		w.ran = append(w.ran, j)
		w.loads[at] = append(w.loads[at], store.LoadAt{At: start.Add(-30 * time.Second), Load: machines.Load{CPU: cpu, Memory: machines.Memory{Total: 1}}})
	}
}

// start puts running jobs on the board.
func (w *world) start(name, at string, n int, ago time.Duration) {
	for range n {
		j := w.job(name, at, w.now.Add(-ago-5*time.Second))
		j.Started, j.Status, j.Runner = w.now.Add(-ago), jobs.Running, "r"
		if at == "hosted" {
			j.Group = "GitHub Actions"
		}
		w.board.Update([]jobs.Job{j}, nil)
	}
}

func (w *world) refresh() {
	w.t.Helper()
	if err := w.Refresh(w.t.Context()); err != nil {
		w.t.Fatal(err)
	}
}

func request(run int64, names ...string) Request {
	r := Request{Repo: "acme/app", RunID: run, Attempt: 1, Workflow: "CI", RouteJob: "route", Profile: "default", Needs: []string{"linux"}, Jobs: []string{"build"}}
	for _, n := range names {
		r.Candidates = append(r.Candidates, Candidate{Name: n, Runner: runners[n]})
	}
	return r
}

func (w *world) ask(r Request) Answer {
	w.t.Helper()
	if err := r.Validate(); err != nil {
		w.t.Fatal(err)
	}
	a, ready := w.Estimate(r)
	if !ready {
		w.t.Fatal("not ready")
	}
	return a
}

// best is the own candidate with the shortest estimate.
func (w *world) best(a Answer) string {
	best := ""
	least := 0
	for _, c := range a.Candidates {
		if c.Seconds != nil && c.Place != match.Hosted && (best == "" || *c.Seconds < least) {
			best, least = c.Name, *c.Seconds
		}
	}
	return best
}

func seconds(t *testing.T, a Answer, name string) int {
	t.Helper()
	c, _ := a.Of(name)
	if c.Seconds == nil {
		t.Fatalf("no estimate for %s: %+v", name, c)
	}
	return *c.Seconds
}

func decision(run int64, at string) decisions.Decision {
	r := request(run, "desktop")
	d := r.decision()
	d.Jobs, d.Runner, d.Decision, d.Target = nil, runners[at], "idle", at
	return d
}
