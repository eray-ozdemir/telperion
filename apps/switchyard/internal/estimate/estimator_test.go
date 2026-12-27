package estimate

import (
	"fmt"
	"slices"
	"sync"
	"testing"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/decisions"
	"github.com/telperiontech/telperion/apps/switchyard/internal/jobs"
	"github.com/telperiontech/telperion/apps/switchyard/internal/machines"
	"github.com/telperiontech/telperion/apps/switchyard/internal/store"
)

func TestLoadedMachineLosesToTheOneThatIsDoneFirst(t *testing.T) {
	w := newWorld(t)
	w.past("build", "desktop", 10, 4, 4, 4)
	w.past("build", "laptop", 10, 6, 6, 6)
	w.refresh()
	a := w.ask(request(1, "desktop", "laptop"))
	if got := w.best(a); got != "desktop" {
		t.Errorf("both idle: %s, want the faster one: %+v", got, a)
	}
	if a.Normal != 240 || !slices.Equal(a.Jobs, []string{"build"}) {
		t.Errorf("normal %d of %v, want 240 of build", a.Normal, a.Jobs)
	}
	w.views[0] = machine("desktop", 4, 8, 90) // it has room all the same
	a = w.ask(request(2, "desktop", "laptop"))
	if c, _ := a.Of("desktop"); !c.Free || c.Slowdown < 3 {
		t.Errorf("desktop: %+v, want free and slowed down", c)
	}
	if got := w.best(a); got != "laptop" {
		t.Errorf("a loaded desktop: %s, want the laptop", got)
	}
	// Without a threshold: where the laptop would take much longer, the loaded one wins.
	w.past("image", "desktop", 10, 5, 5, 5)
	w.past("image", "laptop", 10, 40, 40, 40) // emulated there
	w.refresh()
	r := request(3, "desktop", "laptop")
	r.Jobs = []string{"image"}
	if a = w.ask(r); w.best(a) != "desktop" {
		t.Errorf("an emulated build: %s, want desktop: %+v", w.best(a), a)
	}
}

func TestSimultaneousJobsSpread(t *testing.T) {
	w := newWorld(t)
	w.past("build", "desktop", 10, 4, 4, 4)
	w.past("build", "laptop", 10, 5, 5, 5)
	w.refresh()
	sent := map[string]int{}
	var mu sync.Mutex
	var all sync.WaitGroup
	for run := range int64(12) { // at the same moment, before any of them is busy
		all.Go(func() {
			a, _ := w.Estimate(request(run+1, "desktop", "laptop"))
			mu.Lock()
			defer mu.Unlock()
			sent[w.best(a)]++
		})
	}
	all.Wait()
	if sent["desktop"] < 6 || sent["desktop"] > 8 || sent["laptop"] < 4 {
		t.Errorf("sent %v, want them spread over the 8 and 4 slots", sent)
	}
}

func TestReservations(t *testing.T) {
	w := newWorld(t)
	w.past("build", "desktop", 10, 4, 4, 4)
	w.views = []machines.View{machine("desktop", 0, 1, 0)}
	w.refresh()
	free := func(run int64) bool {
		w.t.Helper()
		c, _ := w.ask(request(run, "desktop", "hosted")).Of("desktop")
		return c.Free
	}
	if !free(1) || !free(1) {
		t.Error("a job is in its own way when it asks again")
	}
	r := request(2, "desktop", "hosted")
	r.Reserve = "hosted" // it goes elsewhere
	if c, _ := w.ask(r).Of("desktop"); c.Free {
		t.Error("the first job's slot is not held")
	}
	elsewhere := decision(1, "hosted")
	elsewhere.Decision = "fallback"
	w.Decided(elsewhere)
	if !free(3) {
		t.Error("the slot is held although the job went to GitHub")
	}
	// Held until the job is there, which then takes the slot itself.
	w.Decided(decision(3, "desktop"))
	if free(4) {
		t.Error("the slot of a decided job is not held")
	}
	e := decision(4, "hosted")
	w.Decided(e)
	w.now = w.now.Add(reservedFor + time.Second)
	if !free(5) {
		t.Error("the slot is held for ever")
	}
	j := w.job("build", "desktop", w.now)
	j.RunID = 5
	w.board.Update([]jobs.Job{j}, nil)
	c, _ := w.ask(request(6, "desktop", "hosted")).Of("desktop")
	if c.Free || c.Wait > 2*240+30 {
		t.Errorf("%+v: the job that has shown up counts twice, or not at all", c)
	}
}

// The last run of a job grows too old for the model while a slot is held for it.
func TestReservationsOutliveTheModel(t *testing.T) {
	for name, named := range map[string][]string{"known": {"build"}, "like the others": nil} {
		t.Run(name, func(t *testing.T) {
			w := newWorld(t)
			w.past("build", "desktop", 10, 4, 4, 4)
			w.refresh()
			first := request(1, "desktop", "laptop")
			first.Jobs = named
			w.ask(first)
			w.ran = nil
			w.past("test", "laptop", 10, 2, 2)
			w.refresh()
			if c, _ := w.ask(request(2, "desktop", "laptop")).Of("desktop"); c.Seconds == nil {
				t.Errorf("no estimate: %+v", c)
			}
		})
	}
}

func TestQueueWait(t *testing.T) {
	w := newWorld(t)
	w.past("build", "desktop", 0, 10, 10, 10)
	w.refresh()
	w.views[0] = machine("desktop", 2, 2, 0)
	w.start("build", "desktop", 1, 8*time.Minute)
	w.start("build", "desktop", 1, 3*time.Minute)
	c, _ := w.ask(request(1, "desktop")).Of("desktop")
	if c.Free || c.Wait != 2*60+5 {
		t.Errorf("wait %d s, want the 2 minutes that the first job still needs, and 5 s", c.Wait)
	}
	// A full group waits although the machine has room.
	w.views[0] = machine("desktop", 2, 8, 0)
	w.views[0].Groups = []machines.GroupView{{Group: machines.Group{Name: "linux", Label: "desktop-box", Busy: 2, Limit: 2}}}
	if c, _ = w.ask(request(1, "desktop")).Of("desktop"); c.Free || c.Wait < 120 {
		t.Errorf("%+v, want the wait for a slot of the group", c)
	}
	// Busy slots of repos nobody watches take half a usual job.
	w = newWorld(t)
	w.past("build", "desktop", 0, 10, 10, 10)
	w.refresh()
	w.views[0] = machine("desktop", 1, 1, 0)
	if c, _ = w.ask(request(1, "desktop")).Of("desktop"); c.Wait != 5*60+5 {
		t.Errorf("wait %d s for an unknown job, want 5 minutes", c.Wait)
	}
}

func TestMissingHistory(t *testing.T) {
	w := newWorld(t)
	if _, ready := w.Estimate(request(1, "desktop")); ready {
		t.Error("an answer before the history was read")
	}
	w.refresh()
	a := w.ask(request(1, "desktop", "laptop", "hosted"))
	for _, c := range a.Candidates {
		if c.Seconds == nil || c.Basis != Default || c.Normal != defaultSeconds {
			t.Errorf("without any history: %+v", c)
		}
	}
	// Three jobs that both ran say how the two compare.
	for _, name := range []string{"a", "b", "c"} {
		w.past(name, "desktop", 0, 4, 4)
		w.past(name, "laptop", 0, 8, 8)
	}
	w.past("build", "desktop", 0, 10, 10)
	w.refresh()
	a = w.ask(request(2, "desktop", "laptop"))
	if c, _ := a.Of("laptop"); c.Basis != Elsewhere || c.Normal != 20*60 {
		t.Errorf("a job that never ran on the laptop: %+v, want twice the 10 minutes", c)
	}
	// An unknown job is like the others of its workflow, on every machine.
	r := request(3, "desktop", "laptop")
	r.Jobs = []string{"never heard of"}
	a = w.ask(r)
	fast, _ := a.Of("desktop")
	slow, _ := a.Of("laptop")
	if fast.Basis != Similar || fast.Normal != 4*60 || slow.Normal != 8*60 || len(a.Jobs) != 0 {
		t.Errorf("an unknown job: %+v and %+v", fast, slow)
	}
}

func TestStaleAndMissingLoad(t *testing.T) {
	w := newWorld(t)
	w.past("build", "desktop", 0, 4, 4, 4)
	w.past("build", "laptop", 0, 2, 2, 2)
	w.refresh()
	w.views[0].Load = nil // an older agent
	w.views[0].Busy = 7
	w.views[1].Presence, w.views[1].Load = machines.Offline, nil // silent for a minute
	a := w.ask(request(1, "desktop", "laptop"))
	if c, _ := a.Of("desktop"); c.Seconds == nil || c.Slowdown < 2 {
		t.Errorf("without a load the busy slots say how loaded it is: %+v", c)
	}
	if c, _ := a.Of("laptop"); c.Seconds != nil || c.Why == "" {
		t.Errorf("an estimate for a machine that is off: %+v", c)
	}
	if a.Normal != 120 {
		t.Errorf("normal %d, want that of the best machine, also while it is off", a.Normal)
	}
	r := request(2, "laptop", "desktop")
	r.Candidates[1].Off = true // e.g. on battery
	if c, _ := w.ask(r).Of("desktop"); c.Seconds != nil || c.Normal != 240 {
		t.Errorf("a machine the action rules out: %+v, want its normal duration only", c)
	}
	if c, _ := w.ask(request(2, "nobody", "desktop")).Of("nobody"); c.Seconds != nil || c.Why == "" {
		t.Errorf("an estimate for labels nobody has: %+v", c)
	}
}

func TestNewJobsAreAddedToTheLoad(t *testing.T) {
	w := newWorld(t)
	w.past("build", "desktop", 0, 4, 4, 4)
	w.refresh()
	quiet := seconds(t, w.ask(request(1, "desktop")), "desktop")
	w.start("build", "desktop", 6, 10*time.Second)
	w.views[0].Busy = 6
	if got := seconds(t, w.ask(request(1, "desktop")), "desktop"); got < quiet*3/2 {
		t.Errorf("%d s after 6 jobs just started, %d s before", got, quiet)
	}
}

func TestLearnsTheRoutesJobs(t *testing.T) {
	w := newWorld(t)
	w.past("build", "desktop", 0, 10, 10, 10)
	w.past("lint", "desktop", 0, 1, 1, 1)
	w.past("other", "desktop", 0, 30)
	for i, j := range w.ran { // each run has all of its jobs
		w.ran[i].RunID = 100 + int64(i%3)
		if j.Name == "other" {
			w.ran[i].RunID = 100
		}
	}
	for run := range int64(3) {
		d := decision(100+run, "desktop")
		w.decided = append(w.decided, store.Decided{Decision: d, At: w.now.Add(-24 * time.Hour)})
	}
	w.refresh()
	r := request(1, "desktop")
	r.Jobs = nil
	a := w.ask(r)
	if !slices.Equal(a.Jobs, []string{"build", "lint"}) || a.Normal != 600 {
		t.Errorf("learned %v, normal %d s; want build and lint, and the longer one's 600 s", a.Jobs, a.Normal)
	}
	r.RouteJob = "another-route"
	if a = w.ask(r); len(a.Jobs) != 0 {
		t.Errorf("another route learned %v", a.Jobs)
	}
	r.Jobs = []string{"buil"} // a name is not a beginning
	if a = w.ask(r); len(a.Jobs) != 0 {
		t.Errorf("buil found %v", a.Jobs)
	}
}

func TestMatrixTakesASlotEach(t *testing.T) {
	w := newWorld(t)
	for i := range 3 {
		w.past(fmt.Sprintf("build (%d)", i), "desktop", 0, 4, 4)
	}
	w.refresh()
	w.views[0] = machine("desktop", 0, 2, 0)
	if c, _ := w.ask(request(1, "desktop")).Of("desktop"); c.Free || c.Wait < 240 {
		t.Errorf("3 jobs in 2 slots: %+v", c)
	}
}

func TestHostedMinutes(t *testing.T) {
	w := newWorld(t)
	w.past("build", "hosted", 0, 3.5, 1)
	w.past("build", "hosted", 0, 2)
	w.start("build", "hosted", 1, 90*time.Second)
	w.refresh()
	a := w.ask(request(1, "hosted"))
	if a.Normal == 0 || seconds(t, a, "hosted") == 0 {
		t.Errorf("no estimate for GitHub's runner: %+v", a)
	}
	total := 0
	for _, h := range a.Hosted {
		if h.Repo != "acme/app" || !slices.Equal(h.Runner, runners["hosted"]) || h.Day != "2026-01-20" {
			t.Errorf("%+v", h)
		}
		total += h.Minutes
	}
	if total != 4+1+2+2 {
		t.Errorf("%d minutes, want every job's rounded up", total)
	}
}

func TestDecidedFindsItsAnswer(t *testing.T) {
	w := newWorld(t)
	w.refresh()
	a := w.ask(request(1, "desktop"))
	d := decision(1, "desktop")
	if _, asked := w.Decided(d); asked {
		t.Error("an answer for a decision without one")
	}
	d.Estimate = &decisions.Estimate{Mode: decisions.On, ID: a.ID}
	if got, asked := w.Decided(d); !asked || got.ID != a.ID || got.Hosted != nil {
		t.Errorf("%+v %v", got, asked)
	}
	d.Estimate = &decisions.Estimate{Mode: decisions.On, ID: "made up"}
	if _, asked := w.Decided(d); asked {
		t.Error("an answer for a made-up id")
	}
}

func TestValidate(t *testing.T) {
	for name, change := range map[string]func(*Request){
		"repo":       func(r *Request) { r.Repo = "" },
		"candidates": func(r *Request) { r.Candidates = nil },
		"twice":      func(r *Request) { r.Candidates = append(r.Candidates, r.Candidates[0]) },
		"no labels":  func(r *Request) { r.Candidates[0].Runner = nil },
		"reserve":    func(r *Request) { r.Reserve = "laptop" },
	} {
		r := request(1, "desktop")
		change(&r)
		if r.Validate() == nil {
			t.Errorf("%s: accepted", name)
		}
	}
}
