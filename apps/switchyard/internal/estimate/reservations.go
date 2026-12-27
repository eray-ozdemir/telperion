package estimate

import (
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/decisions"
	"github.com/telperiontech/telperion/apps/switchyard/internal/jobs"
)

const (
	reservedFor     = 3 * time.Minute
	maxReservations = 200
)

// reservation holds the slots of jobs that were routed and are not there yet.
type reservation struct {
	id      string // of the run and its route
	of      decisions.Decision
	machine string
	labels  []string
	task    task
	at      time.Time
	seen    int // how many of its jobs have shown up
}

func reservationID(d decisions.Decision) string {
	return fmt.Sprintf("%d/%d/%s", d.RunID, d.Attempt, d.Route())
}

// left is how many slots it still holds.
func (r reservation) left() int { return r.task.slots() - r.seen }

// reservations are kept in the order they were made. Not safe for concurrent use.
type reservations []reservation

// put replaces the reservation of the same run and route.
func (rs *reservations) put(r reservation) {
	rs.drop(r.id)
	*rs = append(*rs, r)
	*rs = (*rs)[max(0, len(*rs)-maxReservations):]
}

func (rs *reservations) drop(id string) {
	*rs = slices.DeleteFunc(*rs, func(r reservation) bool { return r.id == id })
}

func (rs reservations) find(id string) (reservation, bool) {
	i := slices.IndexFunc(rs, func(r reservation) bool { return r.id == id })
	if i < 0 {
		return reservation{}, false
	}
	return rs[i], true
}

// rework finds the jobs again in a new model.
func (rs reservations) rework(m *model) {
	for i := range rs {
		rs[i].task = m.routed(rs[i].of)
	}
}

// settle ends those that are over: their jobs are among the unfinished ones, or
// too much time has passed.
func (rs *reservations) settle(open []jobs.Placed, now time.Time) {
	for i, r := range *rs {
		there := 0
		for _, j := range open {
			if j.RunID == r.of.RunID && strings.EqualFold(j.Repo, r.of.Repo) && !j.Created.Before(r.at.Add(-skew)) && decisions.SameLabels(j.Labels, r.labels) {
				there++
			}
		}
		(*rs)[i].seen = max(r.seen, there) // a short job can be gone again
	}
	*rs = slices.DeleteFunc(*rs, func(r reservation) bool { return r.left() <= 0 || now.Sub(r.at) > reservedFor })
}
