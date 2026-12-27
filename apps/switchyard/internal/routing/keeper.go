// Package routing keeps runner-route's decisions, and works out how the choices of
// its rules and of the estimates compare, and how good the estimates were.
package routing

import (
	"context"
	"encoding/json"
	"log/slog"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/decisions"
	"github.com/telperiontech/telperion/apps/switchyard/internal/estimate"
	"github.com/telperiontech/telperion/apps/switchyard/internal/store"
)

// Keeper writes decisions on its own goroutine, so a slow disk never holds up
// runner-route.
type Keeper struct {
	// Save is store.Store.SaveDecision.
	Save func(context.Context, store.Decided) error
	Log  *slog.Logger
	// Estimator gets every decision; nil without a github section.
	Estimator *estimate.Estimator
	queue     chan store.Decided
}

// NewKeeper returns a keeper; Run writes what Add takes.
func NewKeeper(save func(context.Context, store.Decided) error, e *estimate.Estimator, log *slog.Logger) *Keeper {
	return &Keeper{Save: save, Log: log, Estimator: e, queue: make(chan store.Decided, 256)}
}

// Add takes a valid decision, made now. With a full queue (the disk hangs) it is not kept.
func (k *Keeper) Add(d decisions.Decision) {
	kept := store.Decided{Decision: d, At: time.Now()}
	if k.Estimator != nil {
		if a, asked := k.Estimator.Decided(d); asked {
			kept.Answer, _ = json.Marshal(a) // numbers and strings only
		}
	}
	select {
	case k.queue <- kept:
	default:
		k.Log.Warn("the history is behind; a decision was not kept", "run", d.RunID)
	}
}

// Run writes decisions until ctx ends, then the queued ones.
func (k *Keeper) Run(ctx context.Context) {
	for {
		select {
		case d := <-k.queue:
			k.save(ctx, d)
		case <-ctx.Done():
			for {
				select {
				case d := <-k.queue:
					k.save(ctx, d)
				default:
					return
				}
			}
		}
	}
}

func (k *Keeper) save(ctx context.Context, d store.Decided) {
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 3*time.Second)
	defer cancel()
	if err := k.Save(ctx, d); err != nil {
		k.Log.Error("decision not kept", "run", d.RunID, "err", err)
	}
}
