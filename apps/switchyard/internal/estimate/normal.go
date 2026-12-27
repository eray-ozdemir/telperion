package estimate

import (
	"cmp"
	"slices"
)

// run is one successful run of a job on one place.
type run struct {
	seconds float64
	prior   float64 // the slowdown the load just before it lets expect; 1 when that is not known
}

const (
	keptRuns  = 20  // the last ones of a job on a place
	changedBy = 1.5 // a job that is so many times slower, or faster, than explained is another job now
	changedIn = 3   // when it was so this many times in a row
)

// addRun keeps the last runs.
func addRun(runs []run, r run) []run {
	if len(runs) == keptRuns {
		copy(runs, runs[1:])
		runs = runs[:keptRuns-1]
	}
	return append(runs, r)
}

// measured is what the runs of a job on a place say.
type measured struct {
	normal float64 // seconds on a machine with nothing else to do: a quick run of those
	usual  float64 // the middle of them, which other runs are compared with
	runs   []run   // since the job last changed
}

// measure works out the normal duration of at least one run, the oldest first.
func measure(runs []run) measured {
	from := 0
	for i := changedIn; i+changedIn <= len(runs); i++ {
		if i-from >= changedIn && changed(light(runs[from:i]), runs[i:i+changedIn]) {
			from = i
		}
	}
	runs = runs[from:]
	calm := light(runs)
	return measured{normal: quantile(calm, 0.25), usual: median(calm), runs: runs}
}

// light are the durations of the half of the runs that began under the least load.
func light(runs []run) []float64 {
	byLoad := slices.SortedStableFunc(slices.Values(runs), func(a, b run) int { return cmp.Compare(a.prior, b.prior) })
	var calm []float64
	for _, r := range byLoad[:(len(byLoad)+1)/2] {
		calm = append(calm, r.seconds)
	}
	return calm
}

// changed says whether all of the next runs differ from the earlier ones by more
// than the load explains, in the same direction.
func changed(earlier []float64, next []run) bool {
	usual := median(earlier)
	slower := !slices.ContainsFunc(next, func(r run) bool { return r.seconds <= usual*r.prior*changedBy })
	faster := !slices.ContainsFunc(next, func(r run) bool { return r.seconds >= usual/changedBy })
	return slower || faster
}
