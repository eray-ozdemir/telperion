package estimate

import (
	"slices"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/decisions"
	"github.com/telperiontech/telperion/apps/switchyard/internal/jobs"
	"github.com/telperiontech/telperion/apps/switchyard/internal/store"
)

// routes learns which jobs a route is about, from the jobs its runs started on
// the labels it had chosen.
type routes struct {
	byRun map[int64][]decided
	seen  map[string]map[string]map[int64]struct{} // route → job name → runs
}

type decided struct {
	route  string
	labels []string
	at     time.Time
}

func newRoutes() *routes {
	return &routes{byRun: map[int64][]decided{}, seen: map[string]map[string]map[int64]struct{}{}}
}

func (r *routes) decided(d store.Decided) {
	if d.RouteJob == "" || len(d.Runner) == 0 {
		return // from before 1.5: nothing tells its routes apart
	}
	r.byRun[d.RunID] = append(r.byRun[d.RunID], decided{route: d.Route(), labels: d.Runner, at: d.At})
}

func (r *routes) ran(j jobs.Job) {
	for _, d := range r.byRun[j.RunID] {
		if j.Created.Before(d.at.Add(-skew)) || !decisions.SameLabels(j.Labels, d.labels) {
			continue
		}
		if r.seen[d.route] == nil {
			r.seen[d.route] = map[string]map[int64]struct{}{}
		}
		if r.seen[d.route][j.Name] == nil {
			r.seen[d.route][j.Name] = map[int64]struct{}{}
		}
		r.seen[d.route][j.Name][j.RunID] = struct{}{}
	}
}

// names are each route's jobs: those that were there in two thirds of its runs. Where
// two routes chose the same runner once, the other's jobs are not.
func (r *routes) names() map[string][]string {
	all := map[string][]string{}
	for route, jobs := range r.seen {
		runs := map[int64]struct{}{}
		for _, in := range jobs {
			for id := range in {
				runs[id] = struct{}{}
			}
		}
		for name, in := range jobs {
			if 3*len(in) >= 2*len(runs) {
				all[route] = append(all[route], name)
			}
		}
		slices.Sort(all[route])
	}
	return all
}
