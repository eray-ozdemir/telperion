package routing

import (
	"context"
	"encoding/json"
	"log/slog"
	"testing"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/decisions"
	"github.com/telperiontech/telperion/apps/switchyard/internal/estimate"
	"github.com/telperiontech/telperion/apps/switchyard/internal/jobs"
	"github.com/telperiontech/telperion/apps/switchyard/internal/store"
)

var t0 = time.Date(2026, 1, 20, 12, 0, 0, 0, time.UTC)

type history struct {
	decided []store.Decided
	ran     []jobs.Job
}

func (h history) EachDecision(_ context.Context, _ time.Time, do func(store.Decided)) error {
	for _, d := range h.decided {
		do(d)
	}
	return nil
}

func (h history) DecidedJobs(context.Context, time.Time) ([]jobs.Job, error) { return h.ran, nil }

var labels = map[string][]string{"desktop": {"self-hosted", "desktop-box"}, "laptop": {"self-hosted", "laptop-box"}}

// decided is a decision in which the desktop would take 100 s and the laptop 60 s.
func decided(run int64, minute int, mode, rules, choice, went string) store.Decided {
	at := func(s int) *int { return &s }
	answer, _ := json.Marshal(estimate.Answer{ID: "x", Jobs: []string{"build"}, Candidates: []estimate.Estimated{
		{Name: "desktop", Place: "desktop", Seconds: at(100)}, {Name: "laptop", Place: "laptop", Seconds: at(60)},
	}})
	return store.Decided{At: t0.Add(time.Duration(minute) * time.Minute), Answer: answer, Decision: decisions.Decision{
		Repo: "acme/app", RunID: run, Attempt: 1, Target: went, Runner: labels[went], Decision: "idle",
		Estimate: &decisions.Estimate{Mode: mode, ID: "x", Rules: rules, Choice: choice, Source: "own"},
	}}
}

func ran(run int64, minute int, name, place, conclusion string, seconds int) jobs.Job {
	created := t0.Add(time.Duration(minute)*time.Minute + 2*time.Second)
	j := jobs.Job{RunID: run, Name: name, Labels: labels[place], Created: created, Started: created.Add(time.Second), Status: jobs.Running, Conclusion: conclusion}
	if conclusion != "" {
		j.Status, j.Completed = jobs.Completed, created.Add(time.Duration(seconds)*time.Second)
	}
	return j
}

func TestReport(t *testing.T) {
	plain := decided(5, 40, "", "", "", "desktop")
	plain.Estimate, plain.Answer = nil, nil
	failed := decided(6, 50, decisions.On, "desktop", "", "desktop")
	failed.Estimate.Unused, failed.Estimate.ID, failed.Answer = "it did not answer", "", nil
	r, err := Read(t.Context(), history{
		decided: []store.Decided{
			decided(1, 0, decisions.Shadow, "desktop", "laptop", "desktop"),
			decided(2, 10, decisions.On, "desktop", "laptop", "laptop"),
			decided(3, 20, decisions.Shadow, "desktop", "desktop", "desktop"),
			decided(4, 30, decisions.Shadow, "desktop", "desktop", "desktop"),
			decided(4, 35, decisions.Shadow, "desktop", "desktop", "desktop"), // its second attempt
			plain, failed,
		},
		ran: []jobs.Job{
			ran(1, 0, "build", "desktop", "success", 110), ran(1, 0, "other", "desktop", "success", 900),
			ran(2, 10, "build", "laptop", "success", 90),
			ran(3, 20, "build", "desktop", "", 0),
			ran(4, 30, "build", "desktop", "failure", 20), ran(4, 35, "build", "desktop", "success", 300),
		},
	}, t0)
	if err != nil {
		t.Fatal(err)
	}
	total := r.Total
	if total.Decisions != 7 || total.Compared != 5 || total.Agreed != 3 || total.Saved != 80 {
		t.Errorf("total %+v, want 3 of 5 the same, and 2 × 40 s saved", total)
	}
	if total.Measured != 3 || total.Within25 != 1 || total.Within50 != 2 || total.Off == nil || *total.Off != 0.5 {
		t.Errorf("total %+v, want 10%%, 50%% and 200%% off", total)
	}
	if len(r.Places) != 2 || r.Places[0].Name != "desktop" || r.Places[0].Measured != 2 || r.Places[1].Measured != 1 {
		t.Errorf("places %+v", r.Places)
	}
	want := []struct{ chosen, other, state string }{
		{"desktop", "", ""}, {"desktop", "", ""}, {"desktop", "", "success"}, {"desktop", "", "failed"},
		{"desktop", "", "open"}, {"laptop", "desktop", "success"}, {"desktop", "laptop", "success"},
	}
	for i, w := range want {
		item, other := r.Items[i], ""
		if item.Other != nil {
			other = item.Other.Name
		}
		if item.Chosen.Name != w.chosen || other != w.other || item.State != w.state {
			t.Errorf("item %d: %+v, want %+v", i, item, w)
		}
	}
	if last := r.Items[6]; last.Actual == nil || *last.Actual != 110 || *last.Chosen.Estimate != 100 || len(last.Jobs) != 1 {
		t.Errorf("%+v, want build's 110 s against 100 s", last)
	}
}

func TestKeeperWritesWhatIsQueuedAtTheEnd(t *testing.T) {
	var kept []store.Decided
	k := NewKeeper(func(ctx context.Context, d store.Decided) error {
		kept = append(kept, d)
		return ctx.Err()
	}, nil, slog.New(slog.DiscardHandler))
	for range 300 { // more than fit
		k.Add(decisions.Decision{RunID: 1})
	}
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	k.Run(ctx)
	if len(kept) != cap(k.queue) {
		t.Errorf("%d kept, want the %d that were queued", len(kept), cap(k.queue))
	}
}
