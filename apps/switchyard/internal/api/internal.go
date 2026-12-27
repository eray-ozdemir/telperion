package api

import (
	"encoding/json"
	"net/http"
	"strings"

	"github.com/telperiontech/telperion/apps/switchyard/internal/decisions"
	"github.com/telperiontech/telperion/apps/switchyard/internal/estimate"
	"github.com/telperiontech/telperion/apps/switchyard/internal/jobs"
	"github.com/telperiontech/telperion/apps/switchyard/internal/machines"
	"github.com/telperiontech/telperion/apps/switchyard/internal/metrics"
	"github.com/telperiontech/telperion/libs/go-kit/health"
	"github.com/telperiontech/telperion/libs/go-kit/ratelimit"
)

// InternalOptions configure the internal listener.
type InternalOptions struct {
	Registry *machines.Registry
	Jobs     *jobs.Board // nil without a github section in the config
	// Decisions gets what runner-route decides.
	Decisions *decisions.Log
	// Keep, if set, gets them too, to keep them. It must not block.
	Keep func(decisions.Decision)
	// Estimator answers when each candidate would finish a job; nil without a github section.
	Estimator *estimate.Estimator
	Version   string
	// Limits is the rate limit of all decisions together; default DecisionLimiter().
	Limits *ratelimit.Limiter
	// EstimateLimits is the same for the estimates.
	EstimateLimits *ratelimit.Limiter
}

// DecisionLimiter allows five decisions a second after a burst of 50, over all senders.
func DecisionLimiter() *ratelimit.Limiter { return &ratelimit.Limiter{Rate: 5, Burst: 50} }

// NewInternal builds the internal listener: runner-route's status,
// estimates and decisions, /metrics and /healthz. It has no login, so it is never published.
//
// None of it reads the database: the server is healthy as long as it can take
// reports and answer runner-route, even when its history cannot be written.
func NewInternal(o InternalOptions) http.Handler {
	if o.Limits == nil {
		o.Limits = DecisionLimiter()
	}
	if o.EstimateLimits == nil {
		o.EstimateLimits = DecisionLimiter()
	}
	mux := http.NewServeMux()
	mux.Handle("GET /healthz", health.Handler(nil))
	mux.Handle("GET /metrics", metrics.Handler(o.Version, o.Registry.Views, o.Jobs))
	mux.HandleFunc("GET /status/{file}", func(w http.ResponseWriter, r *http.Request) {
		name, isJSON := strings.CutSuffix(r.PathValue("file"), ".json")
		status, ok := o.Registry.Status(name)
		if !isJSON || !ok {
			writeError(w, http.StatusNotFound, "no report from such a machine")
			return
		}
		writeJSON(w, http.StatusOK, status)
	})
	mux.HandleFunc("POST /decisions", o.decision)
	mux.HandleFunc("POST /estimate", o.estimate)
	return mux
}

// decision takes one decisions.Decision. Fields it does not know are ignored,
// so a newer runner-route can report to an older server.
func (o InternalOptions) decision(w http.ResponseWriter, r *http.Request) {
	if ok, wait := o.Limits.Allow("decisions", 1); !ok {
		retryLater(w, wait)
		writeError(w, http.StatusTooManyRequests, "too many decisions")
		return
	}
	var d decisions.Decision
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&d); err != nil {
		writeError(w, http.StatusBadRequest, "send a JSON decision")
		return
	}
	if err := d.Validate(); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	o.Decisions.Add(d)
	if o.Keep != nil {
		o.Keep(d)
	}
	w.WriteHeader(http.StatusNoContent)
}
