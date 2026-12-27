package api

import (
	"encoding/json"
	"net/http"

	"github.com/telperiontech/telperion/apps/switchyard/internal/estimate"
)

// estimate answers one estimate.Request, from memory like everything on this
// listener. Fields it does not know are ignored, as in a decision.
func (o InternalOptions) estimate(w http.ResponseWriter, r *http.Request) {
	if ok, wait := o.EstimateLimits.Allow("estimates", 1); !ok {
		retryLater(w, wait)
		writeError(w, http.StatusTooManyRequests, "too many requests")
		return
	}
	var q estimate.Request
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10)).Decode(&q); err != nil {
		writeError(w, http.StatusBadRequest, "send a JSON request")
		return
	}
	if err := q.Validate(); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if o.Estimator == nil {
		writeError(w, http.StatusServiceUnavailable, "no estimates without a github section in the config")
		return
	}
	a, ready := o.Estimator.Estimate(q)
	if !ready {
		writeError(w, http.StatusServiceUnavailable, "the history has not been read yet")
		return
	}
	writeJSON(w, http.StatusOK, a)
}
