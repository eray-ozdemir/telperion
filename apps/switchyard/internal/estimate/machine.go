package estimate

import (
	"slices"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/jobs"
	"github.com/telperiontech/telperion/apps/switchyard/internal/machines"
)

const (
	leastRest = 30.0        // seconds a running job is taken to need still, however long it ran
	loadLag   = time.Minute // as long a new job is not wholly in the load
	maxAhead  = 1000        // jobs played through
)

// occupancy is what takes a machine's slots, or those of one of its groups.
type occupancy struct {
	taken []float64 // seconds until each slot in use is free
	ahead []float64 // durations of the jobs that take the next free slots
}

func (o occupancy) untilFree(slots, n int, duration float64) float64 {
	return untilFree(slots, o.taken, o.ahead[:min(len(o.ahead), maxAhead)], min(n, maxAhead), duration)
}

// machineNow is a machine at the moment of a request.
type machineNow struct {
	model           *model
	view            machines.View
	running, queued []jobs.Placed // its own, the longest first
	reserved        []reservation
	now             time.Time
	slowdown        float64
}

func newMachineNow(m *model, v machines.View, board jobs.Now, reserved reservations, now time.Time) *machineNow {
	here := func(p jobs.Placed) bool { return p.Place != v.Name }
	mn := &machineNow{
		model: m, view: v, now: now,
		running:  slices.DeleteFunc(slices.Clone(board.Running), here),
		queued:   slices.DeleteFunc(slices.Clone(board.Queued), here),
		reserved: slices.DeleteFunc(slices.Clone(reserved), func(r reservation) bool { return r.machine != v.Name }),
	}
	mn.slowdown = mn.slow()
	return mn
}

// slow is the slowdown with the load as it will be once the jobs that are too new
// to be in it have started.
func (mn *machineNow) slow() float64 {
	slots := float64(max(1, mn.view.Capacity))
	coming := len(mn.queued)
	for _, r := range mn.reserved {
		coming += r.left()
	}
	if mn.view.Load == nil {
		return mn.model.slowdown(mn.view.Name, float64(mn.view.Busy+coming)/slots, 0)
	}
	for _, j := range mn.running {
		if mn.now.Sub(j.Started) < loadLag {
			coming++
		}
	}
	// No more of them than the other slots can run beside the job.
	coming = min(coming, max(0, mn.view.Capacity-1))
	return mn.model.slowdown(mn.view.Name, float64(mn.view.Load.CPU)/100+float64(coming)/slots, memoryUsed(*mn.view.Load))
}

// duration is how long a task takes here from now on.
func (mn *machineNow) duration(t task) float64 {
	normal, _ := mn.model.normal(t, mn.view.Name)
	return normal * mn.slowdown
}

// occupancy is that of the whole machine, or of the group whose label is given.
// busy is what the machine reports for it.
func (mn *machineNow) occupancy(busy int, in func(labels []string) bool) occupancy {
	var o occupancy
	for _, j := range mn.running {
		if in(j.Labels) {
			rest := mn.duration(mn.model.one(j.Repo, j.Workflow, j.Name)) - mn.now.Sub(j.Started).Seconds()
			o.taken = append(o.taken, max(leastRest, rest))
		}
	}
	// A slot that is busy without a running job belongs to a queued one, whose
	// runner is starting, or to a repo that is not watched.
	hidden := max(0, busy-len(o.taken))
	for _, j := range mn.queued {
		if !in(j.Labels) {
			continue
		}
		d := mn.duration(mn.model.one(j.Repo, j.Workflow, j.Name))
		if hidden > 0 {
			hidden--
			o.taken = append(o.taken, d)
			continue
		}
		o.ahead = append(o.ahead, d)
	}
	for range hidden {
		o.taken = append(o.taken, max(leastRest, mn.duration(task{similar: mn.model.order})/2))
	}
	for _, r := range mn.reserved {
		if in(r.labels) {
			d := mn.duration(r.task)
			for range r.left() {
				o.ahead = append(o.ahead, d)
			}
		}
	}
	return o
}

// untilFree is how long the task waits for a slot: of the machine, and of the
// group its labels ask for.
func (mn *machineNow) untilFree(t task, labels []string) float64 {
	d := mn.duration(t)
	all := mn.occupancy(mn.view.Busy, func([]string) bool { return true })
	wait := all.untilFree(mn.view.Capacity, t.slots(), d)
	if g, found := mn.view.GroupFor(labels); found && g.Limit > 0 {
		own := mn.occupancy(g.Busy, func(of []string) bool {
			other, _ := mn.view.GroupFor(of)
			return other.Label == g.Label
		})
		wait = max(wait, own.untilFree(g.Limit, t.slots(), d))
	}
	return wait
}
