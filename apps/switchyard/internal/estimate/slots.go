package estimate

import "slices"

// untilFree plays a machine's slots through: taken are the seconds until each busy one is
// free, ahead the durations of the jobs that take the next free ones first. It
// returns when the last of the n jobs that then come, each of the given duration,
// would start. slots must be at least 1.
func untilFree(slots int, taken, ahead []float64, n int, duration float64) float64 {
	free := slices.Sorted(slices.Values(taken))
	// More jobs than slots, because the limit was lowered: the first to end free nothing.
	free = free[max(0, len(free)-slots):]
	free = append(make([]float64, slots-len(free)), free...)
	start := 0.0
	take := func(d float64) {
		first := 0
		for i := range free {
			if free[i] < free[first] {
				first = i
			}
		}
		start = free[first]
		free[first] += d
	}
	for _, d := range ahead {
		take(d)
	}
	for range n {
		take(duration)
	}
	return start
}
