// Package estimate works out when each of the runners a job could go to would
// finish it: queue wait + normal duration there × the machine's slowdown now.
// DESIGN.md, "Estimated finish time", has the reasons. The model of the past is
// worked out in the background and everything is answered from memory.
package estimate

import (
	"slices"
	"strings"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/decisions"
)

// key is a job as it comes back run after run. Repo is in lower case.
type key struct{ repo, workflow, name string }

func keyOf(repo, workflow, name string) key {
	return key{repo: strings.ToLower(repo), workflow: workflow, name: name}
}

// Where a normal duration comes from, the best source first.
const (
	History   = "history"   // runs of the job on the place
	Elsewhere = "elsewhere" // its runs on others, scaled by how the places compare
	Similar   = "similar"   // other jobs
	Default   = "default"   // nothing is known
)

const (
	defaultSeconds = 5 * 60
	defaultPickup  = 10 // seconds until a free runner takes a job
	sharedJobs     = 3  // as many jobs both places must have run to be compared
)

// model is what the history says. It is never changed once it is built.
type model struct {
	jobs   map[key]map[string]measured // by place
	order  []key                       // of jobs, so that nothing depends on the map's order
	routes map[string][]string         // decisions.Decision.Route → names of the later jobs
	// ratio is how much longer jobs take on the first place than on the second.
	ratio   map[[2]string]float64
	factors map[string]float64 // of each machine, see correction
	pickup  map[string]float64 // of each place, seconds
	hosted  []HostedUse
}

// HostedUse are the minutes that the jobs of a repo used on a runner of GitHub's,
// as billed: every job's rounded up. Day is that of their end in UTC.
type HostedUse struct {
	Day     string   `json:"day"`
	Repo    string   `json:"repo"`
	Runner  []string `json:"runner"`
	Minutes int      `json:"minutes"`
}

// at is the normal duration of a known job on a place.
func (m *model) at(k key, place string) (seconds float64, basis string) {
	places := m.jobs[k]
	if here, ran := places[place]; ran {
		return here.normal, History
	}
	var scaled []float64
	for other, there := range places {
		ratio, compared := m.ratio[[2]string{place, other}]
		if !compared {
			ratio = 1
		}
		scaled = append(scaled, there.normal*ratio)
	}
	return median(scaled), Elsewhere
}

// task is what is known of the jobs that a request is about.
// Its keys are those of one model: another one may not have them any more.
type task struct {
	known   []key // the jobs themselves
	similar []key // others that stand in for them while none is known
}

// slots is how many of them run at the same time.
func (t task) slots() int { return max(1, len(t.known)) }

func (t task) names() []string {
	names := []string{}
	for _, k := range t.known {
		names = append(names, k.name)
	}
	return names
}

// task finds the jobs by their names, else by those the route's runs had.
func (m *model) task(repo, workflow, route string, named []string) task {
	repo = strings.ToLower(repo)
	is := func(name string) func(string) bool {
		return func(n string) bool { return n == name }
	}
	match := []func(string) bool{}
	for _, name := range m.routes[route] {
		match = append(match, is(name))
	}
	if len(named) > 0 {
		match = match[:0]
		for _, name := range named {
			match = append(match, func(n string) bool {
				// A matrix adds " (…)", a called workflow " / …".
				return n == name || strings.HasPrefix(n, name+" (") || strings.HasPrefix(n, name+" / ")
			})
		}
	}
	var t task
	var sameWorkflow, sameRepo []key
	for _, k := range m.order {
		if k.repo != repo {
			continue
		}
		sameRepo = append(sameRepo, k)
		if k.workflow != workflow {
			continue
		}
		sameWorkflow = append(sameWorkflow, k)
		if slices.ContainsFunc(match, func(fits func(string) bool) bool { return fits(k.name) }) {
			t.known = append(t.known, k)
		}
	}
	for _, others := range [][]key{sameWorkflow, sameRepo, m.order} {
		if len(t.similar) == 0 {
			t.similar = others
		}
	}
	return t
}

// routed is the task of the jobs that a decision is for.
func (m *model) routed(d decisions.Decision) task {
	return m.task(d.Repo, d.Workflow, d.Route(), d.Jobs)
}

// one is the task of a single job that runs or waits.
func (m *model) one(repo, workflow, name string) task {
	k := keyOf(repo, workflow, name)
	if _, known := m.jobs[k]; known {
		return task{known: []key{k}}
	}
	return m.task(repo, workflow, "", nil)
}

// normal is how long the task takes on a place that has nothing else to do: the
// longest of its jobs.
func (m *model) normal(t task, place string) (seconds float64, basis string) {
	for _, k := range t.known {
		if s, b := m.at(k, place); s > seconds {
			seconds, basis = s, b
		}
	}
	if len(t.known) > 0 {
		return seconds, basis
	}
	if len(t.similar) == 0 {
		return defaultSeconds, Default
	}
	var all []float64
	for _, k := range t.similar {
		s, _ := m.at(k, place)
		all = append(all, s)
	}
	return median(all), Similar
}

// slowdown is the machine's own reading of the formula.
func (m *model) slowdown(machine string, cpu, memory float64) float64 {
	k, learned := m.factors[machine]
	if !learned {
		k = 1
	}
	return 1 + k*(prior(cpu, memory)-1)
}

func (m *model) wait(place string) float64 {
	if s, known := m.pickup[place]; known {
		return s
	}
	return defaultPickup
}

// day is a time's day in UTC, as in GitHub's usage report.
func day(t time.Time) string { return t.UTC().Format(time.DateOnly) }
