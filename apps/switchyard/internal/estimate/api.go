package estimate

import (
	"errors"
	"fmt"
	"slices"
	"strings"
	"unicode"

	"github.com/telperiontech/telperion/apps/switchyard/internal/decisions"
)

// Request is what runner-route asks before it decides.
type Request struct {
	Repo     string   `json:"repo"` // owner/name
	RunID    int64    `json:"run_id"`
	Attempt  int      `json:"run_attempt"`
	Workflow string   `json:"workflow"`
	RouteJob string   `json:"route_job"`
	Profile  string   `json:"profile"`
	Needs    []string `json:"needs"`
	Jobs     []string `json:"jobs"` // the later jobs by name; none: they are learned
	// Reserve is the candidate that gets the job however the estimates turn out;
	// "": the machine that would finish it first.
	Reserve    string      `json:"reserve"`
	Candidates []Candidate `json:"candidates"`
}

// Candidate is a runner the job could go to.
type Candidate struct {
	Name   string   `json:"name"`   // the action's own
	Runner []string `json:"runner"` // its labels
	// Off: it takes no jobs now, whatever it looks like from here. Only how long
	// the job normally takes there is asked for.
	Off bool `json:"off,omitempty"`
}

const (
	maxCandidates = 32
	maxText       = 300
)

// Validate names every problem of a request.
func (r Request) Validate() error {
	err := r.decision().Validate()
	if len(r.Candidates) == 0 || len(r.Candidates) > maxCandidates {
		err = errors.Join(err, fmt.Errorf("candidates: 1 to %d", maxCandidates))
	}
	seen := map[string]bool{}
	for _, c := range r.Candidates {
		if c.Name == "" || seen[c.Name] || !text(c.Name) || len(c.Runner) == 0 || len(c.Runner) > maxCandidates || slices.ContainsFunc(c.Runner, func(l string) bool { return l == "" || !text(l) }) {
			err = errors.Join(err, errors.New("candidates: each with a name of its own and the runner's labels"))
		}
		seen[c.Name] = true
	}
	if r.Reserve != "" && !seen[r.Reserve] {
		err = errors.Join(err, errors.New("reserve: the name of a candidate"))
	}
	return err
}

func text(s string) bool { return len(s) <= maxText && !strings.ContainsFunc(s, unicode.IsControl) }

// decision is what the request says of the decision to come.
func (r Request) decision() decisions.Decision {
	return decisions.Decision{
		Repo: r.Repo, RunID: r.RunID, Attempt: r.Attempt, Workflow: r.Workflow, RouteJob: r.RouteJob,
		Profile: r.Profile, Needs: r.Needs, Jobs: r.Jobs, Decision: "none",
	}
}

// Answer are the estimates of one request. Times are in whole seconds.
type Answer struct {
	ID   string `json:"id"`
	Time int64  `json:"time"` // unix seconds
	// Normal is how long the job usually takes on the machine that is best at it.
	Normal     int         `json:"normal_seconds"`
	Jobs       []string    `json:"jobs"` // the later jobs; none while they are not known
	Candidates []Estimated `json:"candidates"`
	// Hosted is what the last days cost at GitHub, as far as it can be seen from here.
	Hosted []HostedUse `json:"hosted,omitempty"`
}

// Estimated is a candidate and when it would have finished the job.
type Estimated struct {
	Name     string  `json:"name"`
	Place    string  `json:"place"` // match.Machines.Place
	Free     bool    `json:"free"`  // it has a slot, also after the jobs routed a moment ago
	Wait     int     `json:"wait_seconds"`
	Normal   int     `json:"normal_seconds"`
	Slowdown float64 `json:"slowdown"`
	Basis    string  `json:"basis"`
	// Seconds is nil when there is no estimate; Why says why not.
	Seconds *int   `json:"estimate_seconds,omitempty"`
	Why     string `json:"why,omitempty"`
}

// Of is the candidate with a name.
func (a Answer) Of(name string) (Estimated, bool) {
	i := slices.IndexFunc(a.Candidates, func(c Estimated) bool { return c.Name == name })
	if i < 0 {
		return Estimated{}, false
	}
	return a.Candidates[i], true
}
