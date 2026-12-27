package routing

import (
	"cmp"
	"context"
	"encoding/json"
	"math"
	"slices"
	"strings"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/decisions"
	"github.com/telperiontech/telperion/apps/switchyard/internal/estimate"
	"github.com/telperiontech/telperion/apps/switchyard/internal/jobs"
	"github.com/telperiontech/telperion/apps/switchyard/internal/store"
)

// History is what the report is worked out from (internal/store).
type History interface {
	EachDecision(ctx context.Context, from time.Time, do func(store.Decided)) error
	DecidedJobs(ctx context.Context, from time.Time) ([]jobs.Job, error)
}

// Report are the decisions since a time.
type Report struct {
	Total  Row
	Places []Row  // by name; only those that got a job with an estimate
	Items  []Item // the last one first
}

// Row says how the estimates did, in all or for the jobs sent to one place.
type Row struct {
	Name      string `json:"name"`
	Decisions int    `json:"decisions"`
	// Compared are the decisions in which rules and estimates both chose; Agreed
	// those with the same choice. Saved is by how many seconds the others would have
	// been done earlier where the estimates chose, by their own numbers.
	Compared int `json:"compared"`
	Agreed   int `json:"agreed"`
	Saved    int `json:"saved"`
	// Measured are the estimated jobs that succeeded. Off is the median part by which the
	// actual time was off the estimate, nil without one.
	Measured int      `json:"measured"`
	Off      *float64 `json:"off,omitempty"`
	Within25 int      `json:"within25"`
	Within50 int      `json:"within50"`

	offs []float64
}

// Item is one decision.
type Item struct {
	At       time.Time `json:"at"`
	Repo     string    `json:"repo"`
	Workflow string    `json:"workflow"`
	Jobs     []string  `json:"jobs"` // as learned, else those that ran
	URL      string    `json:"url,omitempty"`
	Needs    []string  `json:"needs"`
	Reason   string    `json:"reason"`
	Mode     string    `json:"mode,omitempty"` // "" without estimates
	// Chosen is where the job went, Other what the rules or the estimates would have
	// chosen instead; nil when they agree, or did not both choose.
	Chosen Choice  `json:"chosen"`
	Other  *Choice `json:"other,omitempty"`
	Source string  `json:"source,omitempty"` // of the estimates' choice
	Unused string  `json:"unused,omitempty"` // why the estimates chose nothing
	// Actual is how long the jobs took from being created to their end; nil until
	// all have succeeded.
	Actual *int `json:"actual,omitempty"`
	// State is that of the jobs: "" while none is there, "open", "success" or "failed".
	State string `json:"state"`
}

// Choice is a candidate and what was estimated for it.
type Choice struct {
	Name     string  `json:"name"`
	Estimate *int    `json:"estimate,omitempty"`
	Wait     int     `json:"wait,omitempty"`
	Normal   int     `json:"normal,omitempty"`
	Slowdown float64 `json:"slowdown,omitempty"`
	Basis    string  `json:"basis,omitempty"`
}

// Read works out the report.
func Read(ctx context.Context, h History, from time.Time) (Report, error) {
	ran, err := h.DecidedJobs(ctx, from)
	if err != nil {
		return Report{}, err
	}
	byRun := map[int64][]jobs.Job{}
	for _, j := range ran {
		byRun[j.RunID] = append(byRun[j.RunID], j)
	}
	r := Report{Total: Row{}, Places: []Row{}, Items: []Item{}}
	places := map[string]*Row{}
	latest := map[int64]map[string]int{} // run and route → its decision before
	var all []store.Decided
	if err := h.EachDecision(ctx, from, func(d store.Decided) { all = append(all, d) }); err != nil {
		return Report{}, err
	}
	until := make([]time.Time, len(all)) // the next attempt's jobs are not this one's
	for i, d := range all {
		if latest[d.RunID] == nil {
			latest[d.RunID] = map[string]int{}
		}
		if before, again := latest[d.RunID][d.Route()]; again {
			until[before] = d.At
		}
		latest[d.RunID][d.Route()] = i
	}
	for i, d := range all {
		item, place := read(d, until[i], byRun[d.RunID])
		r.Items = append(r.Items, item)
		r.Total.add(item)
		if place != "" {
			if places[place] == nil {
				places[place] = &Row{Name: place}
			}
			places[place].add(item)
		}
	}
	slices.Reverse(r.Items)
	r.Total.finish()
	for _, p := range places {
		p.finish()
		r.Places = append(r.Places, *p)
	}
	slices.SortFunc(r.Places, func(a, b Row) int { return cmp.Compare(a.Name, b.Name) })
	return r, nil
}

// early is as much before its decision a job may seem to have been created: clocks differ.
const early = time.Minute

// read makes a decision's item, and says where the job went when that was estimated.
func read(d store.Decided, until time.Time, run []jobs.Job) (Item, string) {
	item := Item{At: d.At, Repo: d.Repo, Workflow: d.Workflow, Jobs: []string{}, Needs: append([]string{}, d.Needs...), Reason: d.Reason,
		Chosen: Choice{Name: target(d.Decision)}}
	var a estimate.Answer
	if d.Answer != nil {
		_ = json.Unmarshal(d.Answer, &a) // an answer of another version: without its numbers
	}
	place := ""
	if e := d.Estimate; e != nil {
		item.Mode, item.Source, item.Unused = e.Mode, e.Source, e.Unused
		if name := e.Chosen(); name != "" {
			item.Chosen = choice(a, name)
		}
		if at, found := a.Of(item.Chosen.Name); found && at.Seconds != nil {
			place = at.Place
		}
		if e.Rules != "" && e.Choice != "" && e.Rules != e.Choice {
			other := e.Choice
			if item.Chosen.Name == e.Choice {
				other = e.Rules
			}
			c := choice(a, other)
			item.Other = &c
		}
	}
	item.follow(d, a.Jobs, until, run)
	return item, place
}

func target(d decisions.Decision) string {
	if d.Group == "" || d.Group == d.Target {
		return d.Target
	}
	return d.Target + "/" + d.Group
}

func choice(a estimate.Answer, name string) Choice {
	c, _ := a.Of(name)
	return Choice{Name: name, Estimate: c.Seconds, Wait: c.Wait, Normal: c.Normal, Slowdown: c.Slowdown, Basis: c.Basis}
}

// follow finds what became of the jobs.
func (i *Item) follow(d store.Decided, names []string, until time.Time, run []jobs.Job) {
	var first, last time.Time
	succeeded, all := 0, 0
	open := false
	for _, j := range run {
		if j.Created.Before(d.At.Add(-early)) || !until.IsZero() && !j.Created.Before(until) || j.Conclusion == jobs.Skipped ||
			len(names) > 0 && !slices.Contains(names, j.Name) || !decisions.SameLabels(j.Labels, d.Runner) {
			continue
		}
		all++
		if !slices.Contains(i.Jobs, j.Name) {
			i.Jobs = append(i.Jobs, j.Name)
		}
		i.URL = j.URL
		open = open || !j.Ended()
		if j.Conclusion == "success" {
			succeeded++
		}
		if first.IsZero() || j.Created.Before(first) {
			first = j.Created
		}
		if j.Completed.After(last) {
			last = j.Completed
		}
	}
	switch {
	case all == 0:
		i.Jobs = append(i.Jobs, names...)
	case open:
		i.State = "open"
	case succeeded < all:
		i.State = "failed"
	default:
		i.State = "success"
		seconds := int(max(0, last.Sub(first).Seconds()))
		i.Actual = &seconds
	}
	slices.SortFunc(i.Jobs, strings.Compare)
}

func (r *Row) add(i Item) {
	r.Decisions++
	if i.Mode != "" && i.Unused == "" {
		r.Compared++
		if i.Other == nil {
			r.Agreed++
		} else if i.Chosen.Estimate != nil && i.Other.Estimate != nil {
			saved := *i.Other.Estimate - *i.Chosen.Estimate
			if i.Mode == decisions.Shadow {
				saved = -saved
			}
			r.Saved += saved
		}
	}
	if i.Actual == nil || i.Chosen.Estimate == nil || *i.Chosen.Estimate <= 0 {
		return
	}
	off := math.Abs(float64(*i.Actual-*i.Chosen.Estimate)) / float64(*i.Chosen.Estimate)
	r.Measured++
	if off <= 0.25 {
		r.Within25++
	}
	if off <= 0.5 {
		r.Within50++
	}
	r.offs = append(r.offs, off)
}

func (r *Row) finish() {
	if n := len(r.offs); n > 0 {
		slices.Sort(r.offs)
		m := math.Round(1000*(r.offs[(n-1)/2]+r.offs[n/2])/2) / 1000
		r.Off = &m
	}
}
