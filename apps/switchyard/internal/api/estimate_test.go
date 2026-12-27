package api

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/decisions"
	"github.com/telperiontech/telperion/apps/switchyard/internal/estimate"
	"github.com/telperiontech/telperion/apps/switchyard/internal/jobs"
	"github.com/telperiontech/telperion/apps/switchyard/internal/machines"
	"github.com/telperiontech/telperion/apps/switchyard/internal/match"
	"github.com/telperiontech/telperion/apps/switchyard/internal/routing"
	"github.com/telperiontech/telperion/apps/switchyard/internal/store"
	"github.com/telperiontech/telperion/libs/go-kit/ratelimit"
	"github.com/telperiontech/telperion/libs/go-kit/session"
)

const question = `{"repo":"acme/app","run_id":7,"run_attempt":1,"workflow":"CI","route_job":"route","needs":["linux"],"from_the_future":1,
	"candidates":[{"name":"laptop/linux","runner":["self-hosted","laptop-box"]},{"name":"linux","runner":["ubuntu-latest"]}]}`

func TestEstimate(t *testing.T) {
	ask := func(h http.Handler, body string) *httptest.ResponseRecorder {
		return call(h, http.MethodPost, "/estimate", body)
	}
	if w := ask(newFixture().internal, question); w.Code != http.StatusServiceUnavailable {
		t.Errorf("without GitHub: %d", w.Code)
	}
	ctx, log := t.Context(), slog.New(slog.DiscardHandler)
	st, err := store.Open(ctx, ":memory:")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	board := jobs.NewBoard(match.New([]match.Machine{{Name: "laptop", Labels: []string{"self-hosted", "laptop-box"}}}), nil, nil, time.Now())
	reg := machines.New(machines.Options{Names: []string{"laptop"}})
	reg.Report("laptop", machines.Report{Power: machines.AC, Capacity: 4})
	estimator := estimate.New(estimate.Options{Past: st, Board: board, Views: reg.Views, Log: log})
	keeper := routing.NewKeeper(st.SaveDecision, estimator, log)
	internal := NewInternal(InternalOptions{Registry: reg, Jobs: board, Decisions: &decisions.Log{}, Keep: keeper.Add, Estimator: estimator,
		EstimateLimits: &ratelimit.Limiter{Rate: 0.001, Burst: 4}})

	if w := ask(internal, question); w.Code != http.StatusServiceUnavailable {
		t.Errorf("before the history was read: %d", w.Code)
	}
	if err := estimator.Refresh(ctx); err != nil {
		t.Fatal(err)
	}
	for _, body := range []string{"nonsense", `{"repo":"acme/app"}`} {
		if w := ask(internal, body); w.Code != http.StatusBadRequest {
			t.Errorf("%s: %d", body, w.Code)
		}
	}
	w := ask(internal, question)
	var a estimate.Answer
	if err := json.Unmarshal(w.Body.Bytes(), &a); err != nil || w.Code != http.StatusOK || len(a.Candidates) != 2 || a.Candidates[0].Seconds == nil || a.ID == "" {
		t.Fatalf("%d %s", w.Code, w.Body)
	}
	if w := ask(internal, question); w.Code != http.StatusTooManyRequests {
		t.Errorf("one too many: %d", w.Code)
	}

	// The decision that follows is kept with its estimate, and shown.
	decided := `{"repo":"acme/app","run_id":7,"run_attempt":1,"workflow":"CI","route_job":"route","needs":["linux"],"target":"laptop","group":"linux",
		"runner":["self-hosted","laptop-box"],"decision":"idle","reason":"has room",
		"estimate":{"mode":"shadow","id":"` + a.ID + `","rules":"laptop/linux","choice":"linux","source":"included"}}`
	if w := call(internal, http.MethodPost, "/decisions", decided); w.Code != http.StatusNoContent {
		t.Fatalf("decision: %d %s", w.Code, w.Body)
	}
	stop, cancel := context.WithCancel(ctx)
	cancel()
	keeper.Run(stop)
	admin2 := NewAdmin(AdminOptions{Registry: reg, Jobs: board, Decisions: &decisions.Log{}, History: st, Log: log, UI: http.NotFoundHandler(),
		Auth: &session.Auth{Password: password, Key: []byte("key"), Cookie: "s", AllowBasic: true}})
	var page routingPage
	w = call(admin2, http.MethodGet, "/api/routing?differ=1", "", admin)
	if err := json.Unmarshal(w.Body.Bytes(), &page); err != nil || page.Total != 1 || page.Summary.Compared != 1 {
		t.Fatalf("%d %s", w.Code, w.Body)
	}
	if i := page.Items[0]; i.Chosen.Name != "laptop/linux" || i.Chosen.Estimate == nil || i.Other == nil || i.Other.Name != "linux" || i.Source != "included" {
		t.Errorf("%+v", i)
	}
	if w := call(admin2, http.MethodGet, "/api/routing", ""); w.Code != http.StatusUnauthorized || strings.Contains(w.Body.String(), "acme") {
		t.Errorf("without a login: %d %s", w.Code, w.Body)
	}
}
