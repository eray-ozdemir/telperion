package demo

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/decisions"
	"github.com/telperiontech/telperion/apps/switchyard/internal/estimate"
	"github.com/telperiontech/telperion/apps/switchyard/internal/jobs"
	"github.com/telperiontech/telperion/apps/switchyard/internal/match"
	"github.com/telperiontech/telperion/apps/switchyard/internal/store"
)

// routed makes up what runner-route decided for the jobs of the last days, in
// shadow mode: with estimates that are a bit off, and at times another choice.
func (d *Jobs) routed(ctx context.Context, past []jobs.Job, now time.Time) error {
	places := Places()
	for _, j := range past {
		place := places.Place(j.Matching())
		if j.Created.Before(now.AddDate(0, 0, -7)) || place == match.Unknown || place == match.Nowhere {
			continue
		}
		if err := d.store.SaveDecision(ctx, d.shadow(j, place)); err != nil {
			return err
		}
	}
	return nil
}

func (d *Jobs) shadow(j jobs.Job, place string) store.Decided {
	name := func(place string) string {
		if place == match.Hosted {
			return "linux"
		}
		return place + "/linux"
	}
	actual := j.Completed.Sub(j.Created).Seconds()
	guess := func(at string, share float64) estimate.Estimated {
		slowdown := float64(100+d.rand.IntN(150)) / 100
		seconds := int(actual * share)
		return estimate.Estimated{Name: name(at), Place: at, Free: true, Wait: 8, Normal: max(1, int(float64(seconds-8)/slowdown)), Slowdown: slowdown, Basis: estimate.History, Seconds: &seconds}
	}
	chosen := guess(place, 0.7+0.7*d.rand.Float64())
	other := guess("laptop", 1.1+d.rand.Float64())
	if place == "laptop" {
		other = guess("desktop", 1.1+d.rand.Float64())
	}
	choice := chosen
	if d.rand.IntN(4) == 0 { // the estimates would have chosen another one
		faster := *chosen.Seconds / 2
		other.Seconds, other.Normal, other.Slowdown = &faster, max(1, faster-8), 1
		choice = other
	}
	answer, _ := json.Marshal(estimate.Answer{ID: fmt.Sprint(j.ID), Time: j.Created.Unix(), Normal: min(chosen.Normal, other.Normal), Jobs: []string{j.Name},
		Candidates: []estimate.Estimated{chosen, other}})
	target, group, decision := place, "linux", "idle"
	if place == match.Hosted {
		target, group, decision = "linux", "", "fallback"
	}
	made := decisions.Decision{Repo: j.Repo, RunID: j.RunID, Attempt: 1, Workflow: j.Workflow, RouteJob: "route", Profile: "default", Needs: []string{"linux"},
		Target: target, Group: group, Runner: j.Labels, Decision: decision, Reason: "has room",
		Estimate: &decisions.Estimate{Mode: decisions.Shadow, ID: fmt.Sprint(j.ID), Rules: chosen.Name, Choice: choice.Name, Source: "own"}}
	if d.rand.IntN(30) == 0 {
		made.Estimate, answer = &decisions.Estimate{Mode: decisions.Shadow, Rules: chosen.Name, Unused: "no answer (curl exit 28)"}, nil
	}
	return store.Decided{Decision: made, At: j.Created.Add(-3 * time.Second), Answer: answer}
}
