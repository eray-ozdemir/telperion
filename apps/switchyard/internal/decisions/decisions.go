// Package decisions keeps what runner-route said it decided. Whoever reaches the
// internal listener can post one, so nothing depends on them but the display and
// the estimates, which a made-up one can only make look busier (internal/estimate).
package decisions

import (
	"errors"
	"fmt"
	"regexp"
	"slices"
	"strings"
	"sync"
	"unicode"

	"github.com/telperiontech/telperion/apps/switchyard/internal/notify"
)

// Decision is what runner-route posts to its report_url.
type Decision struct {
	Repo     string   `json:"repo"` // owner/name
	RunID    int64    `json:"run_id"`
	Attempt  int      `json:"run_attempt"`
	Profile  string   `json:"profile"`
	Needs    []string `json:"needs"`
	Target   string   `json:"target"`
	Group    string   `json:"group"`
	Runner   []string `json:"runner"`   // the labels for runs-on; none when nothing fits
	Decision string   `json:"decision"` // see kinds
	Reason   string   `json:"reason"`
	// Workflow and RouteJob are the workflow and the job that asked for the
	// decision, Jobs the later jobs it named; "" and none before 1.5.
	Workflow string   `json:"workflow,omitempty"`
	RouteJob string   `json:"route_job,omitempty"`
	Jobs     []string `json:"jobs,omitempty"`
	// Estimate is nil while its mode is off.
	Estimate *Estimate `json:"estimate,omitempty"`
}

// Estimate is what became of the estimated finish times. The choices are names
// of candidates, as in the action's request.
type Estimate struct {
	Mode   string `json:"mode"`             // Shadow or On
	ID     string `json:"id,omitempty"`     // of the answer; "" when there was none
	Rules  string `json:"rules,omitempty"`  // what the rules without estimates chose
	Choice string `json:"choice,omitempty"` // what the estimates chose; "" when they could not
	Source string `json:"source,omitempty"` // the source of Choice, by its name in the action's config
	Unused string `json:"unused,omitempty"` // why the estimates chose nothing
}

// The modes of Estimate.
const (
	Shadow = "shadow" // the rules decide, the estimates are recorded
	On     = "on"
)

// Chosen is the candidate the job was sent to.
func (e Estimate) Chosen() string {
	if e.Mode == On && e.Choice != "" {
		return e.Choice
	}
	return e.Rules
}

// Route says which routes are the same one, run after run: those of one job
// of a workflow, for the same profile and needs.
func (d Decision) Route() string {
	return strings.Join(append([]string{strings.ToLower(d.Repo), d.Workflow, d.RouteJob, d.Profile}, set(d.Needs)...), "\x00")
}

// Limits of a decision.
const (
	maxName   = 100
	maxList   = 32
	maxReason = 500
	maxTitle  = 300 // of a workflow or a job, which GitHub lets be long
)

var (
	validRepo = regexp.MustCompile(`^[A-Za-z0-9._-]{1,100}/[A-Za-z0-9._-]{1,100}$`)
	kinds     = []string{"idle", "queue", "fallback", "none"}
)

// Validate names every problem of a decision.
func (d Decision) Validate() error {
	var errs []error
	if !validRepo.MatchString(d.Repo) {
		errs = append(errs, errors.New("repo: owner/name"))
	}
	if d.RunID < 1 || d.Attempt < 1 {
		errs = append(errs, errors.New("run_id and run_attempt: at least 1"))
	}
	if !slices.Contains(kinds, d.Decision) {
		errs = append(errs, fmt.Errorf("decision: %s", strings.Join(kinds, ", ")))
	}
	text := func(name string, most int, values ...string) {
		if len(values) > maxList || slices.ContainsFunc(values, func(v string) bool {
			return len([]rune(v)) > most || strings.ContainsFunc(v, unicode.IsControl)
		}) {
			errs = append(errs, fmt.Errorf("%s: at most %d characters, none of them control characters", name, most))
		}
	}
	text("profile", maxName, d.Profile)
	text("target", maxName, d.Target)
	text("group", maxName, d.Group)
	text("needs", maxName, d.Needs...)
	text("runner", maxName, d.Runner...)
	text("reason", maxReason, d.Reason)
	text("workflow", maxTitle, d.Workflow)
	text("route_job", maxName, d.RouteJob)
	text("jobs", maxTitle, d.Jobs...)
	if e := d.Estimate; e != nil {
		if e.Mode != Shadow && e.Mode != On {
			errs = append(errs, fmt.Errorf("estimate.mode: %s or %s", Shadow, On))
		}
		text("estimate", maxTitle, e.ID, e.Rules, e.Choice, e.Source, e.Unused)
	}
	return errors.Join(errs...)
}

// kept is how many decisions are remembered.
const kept = 500

// Log is the last decisions, in memory. The zero value is ready; safe for concurrent use.
type Log struct {
	hub  notify.Hub
	mu   sync.RWMutex
	last []Decision // the oldest first
}

// Add takes a valid decision.
func (l *Log) Add(d Decision) {
	l.mu.Lock()
	l.last = append(l.last, d)
	if len(l.last) > kept {
		l.last = slices.Delete(l.last, 0, 1)
	}
	l.mu.Unlock()
	l.hub.Notify()
}

// Find returns the latest decision that sent jobs with these labels, in a run
// of repo, to a runner. A re-run of only the failed jobs keeps the decision of
// the attempt before, so the attempt does not matter.
func (l *Log) Find(repo string, runID int64, labels []string) (Decision, bool) {
	l.mu.RLock()
	defer l.mu.RUnlock()
	for _, d := range slices.Backward(l.last) {
		if d.RunID == runID && strings.EqualFold(d.Repo, repo) && len(d.Runner) > 0 && SameLabels(d.Runner, labels) {
			return d, true
		}
	}
	return Decision{}, false
}

// Subscribe returns a channel that gets a value after every decision (notify.Hub).
func (l *Log) Subscribe() (<-chan struct{}, func()) { return l.hub.Subscribe() }

// SameLabels says whether two lists have the same labels, in any order, ignoring
// case as GitHub does.
func SameLabels(a, b []string) bool { return slices.Equal(set(a), set(b)) }

// set is the labels in lower case and in order.
func set(labels []string) []string {
	out := make([]string, 0, len(labels))
	for _, l := range labels {
		out = append(out, strings.ToLower(l))
	}
	slices.Sort(out)
	return slices.Compact(out)
}
