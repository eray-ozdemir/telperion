package estimate

import (
	"cmp"
	"context"
	"crypto/rand"
	"log/slog"
	"math"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/decisions"
	"github.com/telperiontech/telperion/apps/switchyard/internal/jobs"
	"github.com/telperiontech/telperion/apps/switchyard/internal/machines"
	"github.com/telperiontech/telperion/apps/switchyard/internal/match"
)

// Options configure an Estimator.
type Options struct {
	Past  Past
	Board *jobs.Board
	Views func() []machines.View // machines.Registry.Views
	Log   *slog.Logger
	Now   func() time.Time // default time.Now
}

// Estimator answers runner-route from memory. It is safe for concurrent use.
type Estimator struct {
	o Options

	mu       sync.Mutex // one request after the other: each sees what the one before reserved
	model    *model     // nil until the history was read once
	reserved reservations
	answers  []Answer // the last ones, for the decisions that follow them
}

// New returns an estimator that has no answer before Refresh or Run.
func New(o Options) *Estimator {
	if o.Now == nil {
		o.Now = time.Now
	}
	return &Estimator{o: o}
}

const (
	refreshAtMost  = time.Minute
	refreshAtLeast = 10 * time.Minute
	keptAnswers    = 500
)

// Run keeps the model up to date until ctx ends: it is worked out anew when jobs
// have ended, at most once a minute, and every ten minutes, as runs grow old.
func (e *Estimator) Run(ctx context.Context) {
	t := time.NewTicker(refreshAtMost)
	defer t.Stop()
	finished, last := -1, time.Time{}
	for {
		if n := e.o.Board.Now().Finished; n != finished || time.Since(last) >= refreshAtLeast {
			if err := e.Refresh(ctx); err != nil && ctx.Err() == nil {
				e.o.Log.Error("the estimates' history was not read", "err", err)
			} else {
				finished, last = n, time.Now()
			}
		}
		select {
		case <-ctx.Done():
			return
		case <-t.C:
		}
	}
}

// Refresh works the model out.
func (e *Estimator) Refresh(ctx context.Context) error {
	m, err := build(ctx, e.o.Past, e.o.Board.Machines(), e.o.Now())
	if err != nil {
		return err
	}
	e.mu.Lock()
	defer e.mu.Unlock()
	e.model = m
	return nil
}

// Estimate answers a valid request and reserves the slots of its job. It is false
// while the history has not been read yet.
func (e *Estimator) Estimate(r Request) (Answer, bool) {
	board, views, now := e.o.Board.Now(), e.o.Views(), e.o.Now()
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.model == nil {
		return Answer{}, false
	}
	d := r.decision()
	id := reservationID(d)
	e.reserved.settle(slices.Concat(board.Running, board.Queued), now)
	e.reserved.drop(id) // asked again: the job is not in its own way
	t := e.model.task(r.Repo, r.Workflow, d.Route(), r.Jobs)
	a := Answer{ID: rand.Text(), Time: now.Unix(), Jobs: t.names(), Hosted: e.hosted(board, now)}
	for _, c := range r.Candidates {
		a.Candidates = append(a.Candidates, e.candidate(c, t, board, views, now))
	}
	a.Normal = usual(a.Candidates)
	if i := e.reserve(r, a); i >= 0 {
		e.reserved.put(reservation{id: id, runID: r.RunID, repo: r.Repo, machine: a.Candidates[i].Place, labels: r.Candidates[i].Runner, task: t, at: now})
	}
	e.answers = append(e.answers[max(0, len(e.answers)-keptAnswers+1):], a)
	return a, true
}

// candidate is the estimate of one candidate.
func (e *Estimator) candidate(c Candidate, t task, board jobs.Now, views []machines.View, now time.Time) Estimated {
	at := e.o.Board.Machines().Place(match.Job{Labels: c.Runner})
	out := Estimated{Name: c.Name, Place: at, Slowdown: 1}
	if at == match.Unknown || e.o.Board.Machines().Router(at) {
		out.Why = "no machine that runs jobs has just these labels"
		return out
	}
	p := place(at, c.Runner)
	normal, basis := e.model.normal(t, p)
	out.Normal, out.Basis = whole(normal), basis
	if c.Off {
		out.Why = "it takes no jobs now"
		return out
	}
	wait := e.model.wait(p)
	if at != match.Hosted {
		i := slices.IndexFunc(views, func(v machines.View) bool { return v.Name == at })
		if i < 0 || views[i].Presence != machines.Online || views[i].Capacity <= 0 {
			out.Why = "it is offline, or its autoscaler does not answer"
			return out
		}
		mn := newMachineNow(e.model, views[i], board, e.reserved, now)
		slot := mn.untilFree(t, c.Runner)
		out.Slowdown = math.Round(100*mn.slowdown) / 100
		out.Free = slot == 0
		wait += slot
		normal *= mn.slowdown
	} else {
		out.Free = true
	}
	seconds := whole(wait + normal)
	out.Wait, out.Seconds = whole(wait), &seconds
	return out
}

func whole(seconds float64) int { return int(math.Round(seconds)) }

// usual is how long the job takes on the machine that is best at it, also when that
// is off; on GitHub's best runner when no machine was asked for.
func usual(all []Estimated) int {
	least := func(hosted bool) int {
		best := 0
		for _, c := range all {
			if c.Basis != "" && (c.Place == match.Hosted) == hosted && (best == 0 || c.Normal < best) {
				best = c.Normal
			}
		}
		return best
	}
	return cmp.Or(least(false), least(true))
}

// reserve is the candidate whose slots are to be held, -1 when none has any.
func (e *Estimator) reserve(r Request, a Answer) int {
	best := -1
	for i, c := range a.Candidates {
		if c.Place == match.Hosted || c.Seconds == nil || r.Reserve != "" && c.Name != r.Reserve {
			continue
		}
		if best < 0 || *c.Seconds < *a.Candidates[best].Seconds {
			best = i
		}
	}
	return best
}

// Decided takes a valid decision: the job's slots are held where it was sent. It
// returns the answer the decision was given, without what is not kept of it.
func (e *Estimator) Decided(d decisions.Decision) (Answer, bool) {
	at := e.o.Board.Machines().Place(match.Job{Labels: d.Runner})
	e.mu.Lock()
	defer e.mu.Unlock()
	id, now := reservationID(d), e.o.Now()
	if e.model != nil {
		before, _ := e.reserved.find(id)
		e.reserved.drop(id)
		if len(d.Runner) > 0 && at != match.Hosted && at != match.Unknown {
			t := e.model.task(d.Repo, d.Workflow, d.Route(), d.Jobs)
			e.reserved.put(reservation{id: id, runID: d.RunID, repo: d.Repo, machine: at, labels: d.Runner, task: t, at: now, seen: before.seen})
		}
	}
	if d.Estimate == nil || d.Estimate.ID == "" {
		return Answer{}, false
	}
	i := slices.IndexFunc(e.answers, func(a Answer) bool { return a.ID == d.Estimate.ID })
	if i < 0 {
		return Answer{}, false
	}
	a := e.answers[i]
	a.Hosted = nil
	return a, true
}

// hosted is what GitHub's runners did in the last days, up to now.
func (e *Estimator) hosted(board jobs.Now, now time.Time) []HostedUse {
	all := slices.Clone(e.model.hosted)
	for _, j := range board.Running {
		if j.Place == match.Hosted {
			all = append(all, HostedUse{Day: day(now), Repo: j.Repo, Runner: j.Labels, Minutes: billed(now.Sub(j.Started))})
		}
	}
	slices.SortFunc(all, func(a, b HostedUse) int {
		return cmp.Or(strings.Compare(a.Day, b.Day), strings.Compare(a.Repo, b.Repo), slices.Compare(a.Runner, b.Runner))
	})
	return all
}
