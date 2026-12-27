package store

import (
	"testing"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/decisions"
	"github.com/telperiontech/telperion/apps/switchyard/internal/jobs"
	"github.com/telperiontech/telperion/apps/switchyard/internal/machines"
)

func TestDecisions(t *testing.T) {
	ctx, s := t.Context(), open(t, ":memory:")
	d := decisions.Decision{Repo: "acme/app", RunID: 7, Attempt: 1, Runner: []string{"self-hosted", "desktop-box"}, Decision: "idle"}
	for _, minute := range []float64{0, 10, 20} {
		kept := Decided{Decision: d, At: at(minute)}
		if minute == 20 {
			kept.Answer = []byte(`{"id":"x"}`)
		}
		if err := s.SaveDecision(ctx, kept); err != nil {
			t.Fatal(err)
		}
	}
	mine, other := job(1, 1, 11, "success", "desktop-box"), job(2, 1, 11, "success", "desktop-box")
	mine.RunID, other.RunID = 7, 8
	save(t, s, mine, other)
	var read []Decided
	if err := s.EachDecision(ctx, at(5), func(d Decided) { read = append(read, d) }); err != nil {
		t.Fatal(err)
	}
	if len(read) != 2 || read[0].Answer != nil || string(read[1].Answer) != `{"id":"x"}` || read[1].RunID != 7 || !read[1].At.Equal(at(20)) {
		t.Errorf("read %+v", read)
	}
	if ran, err := s.DecidedJobs(ctx, at(5)); err != nil || len(ran) != 1 || ran[0].RunID != 7 || ran[0].Name != mine.Name {
		t.Errorf("jobs of decided runs: %+v, %v", ran, err)
	}
	if _, err := s.Prune(ctx, at(15)); err != nil {
		t.Fatal(err)
	}
	read = nil
	if err := s.EachDecision(ctx, time.Time{}, func(d Decided) { read = append(read, d) }); err != nil || len(read) != 1 {
		t.Errorf("%d left after pruning, %v", len(read), err)
	}
}

func TestDurationsAndLoads(t *testing.T) {
	ctx, s := t.Context(), open(t, ":memory:")
	if _, err := s.WatchRepo(ctx, 1, "acme/app"); err != nil {
		t.Fatal(err)
	}
	never := job(3, 1, 30, jobs.Skipped, "desktop-box")
	never.Started = time.Time{}
	save(t, s, job(2, 1, 20, "success", "desktop-box"), job(1, 1, 10, "failure", "desktop-box"), never)
	var ids []string
	if err := s.EachRan(ctx, at(0), func(j jobs.Job) { ids = append(ids, j.Conclusion+" "+j.Repo+" "+j.Labels[len(j.Labels)-1]) }); err != nil {
		t.Fatal(err)
	}
	if len(ids) != 2 || ids[0] != "failure acme/app desktop-box" || ids[1] != "success acme/app desktop-box" {
		t.Errorf("ran: %q, want the first ended first, and none without a runner", ids)
	}
	for _, minute := range []float64{0, 1, 2} {
		if err := s.Remember(ctx, map[string]machines.Last{"desktop": {Received: at(minute),
			Report: machines.Report{Load: &machines.Load{CPU: int(10 * minute), Memory: machines.Memory{Used: 1, Total: 2}}}}}); err != nil {
			t.Fatal(err)
		}
	}
	var cpu []int
	if err := s.EachLoad(ctx, at(1), func(machine string, l LoadAt) { cpu = append(cpu, l.Load.CPU) }); err != nil || len(cpu) != 2 || cpu[0] != 10 || cpu[1] != 20 {
		t.Errorf("loads %v, %v", cpu, err)
	}
}
