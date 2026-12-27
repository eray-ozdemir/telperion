package estimate

import (
	"cmp"
	"context"
	"maps"
	"slices"
	"strings"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/jobs"
	"github.com/telperiontech/telperion/apps/switchyard/internal/match"
	"github.com/telperiontech/telperion/apps/switchyard/internal/store"
)

// Past is the history the model is worked out from (internal/store).
type Past interface {
	EachRan(ctx context.Context, from time.Time, do func(jobs.Job)) error
	EachLoad(ctx context.Context, from time.Time, do func(machine string, l store.LoadAt)) error
	EachDecision(ctx context.Context, from time.Time, do func(store.Decided)) error
}

const (
	reach      = 14 * 24 * time.Hour // how far back the model looks
	billedDays = 3                   // as long GitHub's usage report may lack a job
	keptWaits  = 50                  // the last ones of a place
	loadBefore = 2 * time.Minute     // as old the load before a job's start may be
	// Clocks differ, and GitHub gives whole seconds: as much earlier than its
	// decision a job may seem to have been created.
	skew = time.Minute
)

// place is where a job ran, as the model tells places apart: GitHub's runners by
// their labels, since they are of different speed.
func place(at string, labels []string) string {
	if at != match.Hosted {
		return at
	}
	lower := strings.Split(strings.ToLower(strings.Join(labels, "\n")), "\n")
	slices.Sort(lower)
	return match.Hosted + ":" + strings.Join(lower, ",")
}

type builder struct {
	places match.Machines
	now    time.Time
	loads  map[string][]loadAt
	runs   map[key]map[string][]run
	waits  map[string][]float64
	routes *routes
	hosted map[hostedKey]int
}

// loadAt is a load as the model needs it, small since there is one a minute.
type loadAt struct {
	at    int64
	prior float32
}

type hostedKey struct{ day, repo, runner string }

// build reads the history once.
func build(ctx context.Context, past Past, places match.Machines, now time.Time) (*model, error) {
	b := &builder{
		places: places, now: now, loads: map[string][]loadAt{}, runs: map[key]map[string][]run{},
		waits: map[string][]float64{}, routes: newRoutes(), hosted: map[hostedKey]int{},
	}
	from := now.Add(-reach)
	if err := past.EachLoad(ctx, from, func(machine string, l store.LoadAt) {
		b.loads[machine] = append(b.loads[machine], loadAt{at: l.At.Unix(), prior: float32(prior(float64(l.Load.CPU)/100, memoryUsed(l.Load)))})
	}); err != nil {
		return nil, err
	}
	if err := past.EachDecision(ctx, from, b.routes.decided); err != nil {
		return nil, err
	}
	if err := past.EachRan(ctx, from, b.add); err != nil {
		return nil, err
	}
	return b.model(), nil
}

func (b *builder) add(j jobs.Job) {
	at := b.places.Place(j.Matching())
	if at == match.Unknown || at == match.Nowhere || b.places.Router(at) {
		return
	}
	b.routes.ran(j)
	if at == match.Hosted {
		b.bill(j)
	}
	p := place(at, j.Labels)
	b.waits[p] = append(b.waits[p][max(0, len(b.waits[p])-keptWaits+1):], max(0, j.Started.Sub(j.Created).Seconds()))
	if j.Conclusion != "success" {
		return // it ended early, or late
	}
	k := keyOf(j.Repo, j.Workflow, j.Name)
	if b.runs[k] == nil {
		b.runs[k] = map[string][]run{}
	}
	b.runs[k][p] = addRun(b.runs[k][p], run{seconds: max(1, j.Completed.Sub(j.Started).Seconds()), prior: b.before(at, j.Started)})
}

// before is the slowdown that the machine's load just before a time lets
// expect; 1 when it is not known.
func (b *builder) before(machine string, t time.Time) float64 {
	loads := b.loads[machine]
	next, _ := slices.BinarySearchFunc(loads, t.Unix()+1, func(l loadAt, at int64) int { return cmp.Compare(l.at, at) })
	if next == 0 || t.Sub(time.Unix(loads[next-1].at, 0)) > loadBefore {
		return 1
	}
	return float64(loads[next-1].prior)
}

func (b *builder) bill(j jobs.Job) {
	if j.Completed.Before(b.now.AddDate(0, 0, -billedDays)) {
		return
	}
	b.hosted[hostedKey{day(j.Completed), j.Repo, strings.Join(j.Labels, "\n")}] += billed(j.Completed.Sub(j.Started))
}

// billed is a job's time in GitHub's minutes: whole ones, rounded up.
func billed(d time.Duration) int { return int((max(0, d) + time.Minute - 1) / time.Minute) }

func (b *builder) model() *model {
	m := &model{jobs: map[key]map[string]measured{}, routes: b.routes.names(), factors: map[string]float64{}, pickup: map[string]float64{}}
	fixes := map[string]*correction{}
	for k, places := range b.runs {
		m.jobs[k] = map[string]measured{}
		for p, runs := range places {
			one := measure(runs)
			m.jobs[k][p] = one
			if fixes[p] == nil {
				fixes[p] = &correction{}
			}
			for _, r := range one.runs {
				fixes[p].add(r.seconds/one.usual, r.prior)
			}
			one.runs = nil // not needed any more
			m.jobs[k][p] = one
		}
	}
	m.order = slices.SortedFunc(maps.Keys(m.jobs), func(a, b key) int {
		return cmp.Or(strings.Compare(a.repo, b.repo), strings.Compare(a.workflow, b.workflow), strings.Compare(a.name, b.name))
	})
	for p, c := range fixes {
		m.factors[p] = c.factor()
	}
	for p, waits := range b.waits {
		m.pickup[p] = quantile(waits, 0.25)
	}
	m.ratio = ratios(m.jobs)
	for k, minutes := range b.hosted {
		m.hosted = append(m.hosted, HostedUse{Day: k.day, Repo: k.repo, Runner: strings.Split(k.runner, "\n"), Minutes: minutes})
	}
	return m
}

// ratios compares every two places by the jobs that both have run.
func ratios(all map[key]map[string]measured) map[[2]string]float64 {
	shared := map[[2]string][]float64{}
	for _, places := range all {
		for a, x := range places {
			for b, y := range places {
				if a != b {
					pair := [2]string{a, b}
					shared[pair] = append(shared[pair], x.normal/y.normal)
				}
			}
		}
	}
	ratio := map[[2]string]float64{}
	for pair, each := range shared {
		if len(each) >= sharedJobs {
			ratio[pair] = median(each)
		}
	}
	return ratio
}
