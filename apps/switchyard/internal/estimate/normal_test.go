package estimate

import (
	"math"
	"testing"
)

func runs(prior float64, seconds ...float64) (all []run) {
	for _, s := range seconds {
		all = append(all, run{seconds: s, prior: prior})
	}
	return all
}

func join(parts ...[]run) (all []run) {
	for _, p := range parts {
		all = append(all, p...)
	}
	return all
}

func TestMeasure(t *testing.T) {
	for name, c := range map[string]struct {
		runs []run
		want float64
	}{
		"one run":                      {runs(1, 100), 100},
		"the quick ones, not the mean": {runs(1, 100, 110, 105, 400, 100, 390), 100},
		"busy runs do not count":       {join(runs(3, 300, 310, 320), runs(1, 100, 104, 102)), 100},
		"slower since a change":        {join(runs(1, 100, 100, 100, 100, 100), runs(1, 200, 210, 205)), 200},
		"faster since a change":        {join(runs(1, 400, 400, 400, 400, 400), runs(1, 100, 101, 102)), 100},
		"two slow ones are no change":  {join(runs(1, 100, 100, 100, 100), runs(1, 200, 210)), 100},
		"slow because of the load":     {join(runs(1, 100, 100, 100, 100), runs(3, 290, 300, 310)), 100},
	} {
		if got := measure(c.runs); got.normal != c.want {
			t.Errorf("%s: %v, want %v", name, got.normal, c.want)
		}
	}
}

func TestAddRunKeepsTheLast(t *testing.T) {
	var all []run
	for i := range 3 * keptRuns {
		all = addRun(all, run{seconds: float64(i)})
	}
	if len(all) != keptRuns || all[0].seconds != 2*keptRuns || all[keptRuns-1].seconds != 3*keptRuns-1 {
		t.Errorf("kept %d runs from %v to %v", len(all), all[0].seconds, all[len(all)-1].seconds)
	}
}

func TestPrior(t *testing.T) {
	for _, c := range []struct{ cpu, memory, want float64 }{
		{0, 0, 1}, {0.35, 0, 1.13}, {0.5, 0.3, 1.38}, {0.9, 0, 3.19}, {1, 0, 4}, {1.5, 0, 4}, {0, 0.9, 2.29}, {1, 1, 10},
	} {
		if got := prior(c.cpu, c.memory); math.Abs(got-c.want) > 0.01 {
			t.Errorf("prior(%v, %v) = %.2f, want %.2f", c.cpu, c.memory, got, c.want)
		}
	}
}

func TestCorrection(t *testing.T) {
	var none, same, worse, unhurt correction
	for range 50 {
		none.add(3, 1.1) // hardly loaded: says nothing
		same.add(3, 3)
		worse.add(5, 3)
		unhurt.add(1, 3)
	}
	if none.factor() != 1 || same.factor() != 1 {
		t.Errorf("factors %v and %v, want 1", none.factor(), same.factor())
	}
	if f := worse.factor(); f < 1.8 || f > 2 {
		t.Errorf("factor of a machine that suffers twice as much: %v", f)
	}
	if f := unhurt.factor(); f < 0 || f > 0.15 {
		t.Errorf("factor of a machine that does not mind: %v", f)
	}
}

func TestUntilFree(t *testing.T) {
	for name, c := range map[string]struct {
		slots        int
		taken, ahead []float64
		n            int
		want         float64
	}{
		"room":                     {2, []float64{50}, nil, 1, 0},
		"full":                     {2, []float64{50, 30}, nil, 1, 30},
		"others wait too":          {2, []float64{50, 30}, []float64{100}, 1, 50},
		"others take the room":     {2, nil, []float64{100, 70}, 1, 70},
		"three jobs in two slots":  {2, nil, nil, 3, 10},
		"more jobs than slots now": {1, []float64{20, 30, 40}, nil, 1, 40},
	} {
		if got := untilFree(c.slots, c.taken, c.ahead, c.n, 10); got != c.want {
			t.Errorf("%s: %v, want %v", name, got, c.want)
		}
	}
}
