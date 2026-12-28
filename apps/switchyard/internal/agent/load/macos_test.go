package load

import (
	"context"
	"errors"
	"testing"
	"time"
)

// From a Mac of 36 GB, shortened. The virtual machine of Docker Desktop had given
// back about 10 GB, which still are anonymous pages.
const (
	vmStatOutput = `Mach Virtual Memory Statistics: (page size of 16384 bytes)
Pages free:                                    15548.
Pages active:                                 538031.
Pages inactive:                              1432040.
Pages wired down:                             155399.
Pages purgeable:                               36668.
"Translation faults":                      710789335.
File-backed pages:                            629641.
Anonymous pages:                             1340536.
Pages stored in compressor:                   396506.
Pages occupied by compressor:                 161107.
Swapouts:                                          0.
`
	topOutput = `Processes: 921 total, 3 running, 918 sleeping, 4284 threads 
2026/12/28 04:20:40
Load Avg: 4.90, 3.08, 2.55 
CPU usage: 47.5% user, 8.12% sys, 44.81% idle 
SharedLibs: 1273M resident, 109M data, 91M linkedit.
MemRegions: 267788 total, 2571M resident, 225M private, 19G shared.
PhysMem: 35G used (2428M wired, 2517M compressor), 319M unused.

MEM   CMPRS
12M   6416K
11G   476M 
759M  173M 
9872K 0B   
`
	macTotal = 38654705664

	// What vm_stat alone gives.
	anonymous = (1340536 - 36668) * 16384
	kernel    = (155399 + 161107) * 16384
)

func TestMacMemory(t *testing.T) {
	const held = 11<<30 + (12+759-476-173)<<20 + (9872-6416)<<10
	const table = "\nMEM   CMPRS\n"
	for name, c := range map[string]struct {
		top  string
		want int64
	}{
		"what was given back is free":           {topOutput, held + kernel},
		"footprints beyond the anonymous pages": {topOutput + "20G   0B   \n", anonymous + kernel},
		"no top":                                {"", anonymous + kernel},
		"no processes":                          {table, anonymous + kernel},
		"other columns":                         {"\nMEM   PURG\n12M   0B\n", anonymous + kernel},
		"a line cut off":                        {topOutput + "12M", anonymous + kernel},
		"an unknown size":                       {topOutput + "12M   N/A\n", anonymous + kernel},
		"an unknown unit":                       {topOutput + "12P   0B\n", anonymous + kernel},
		"no unit":                               {topOutput + "12   0B\n", anonymous + kernel},
	} {
		got, err := macMemory(vmStatOutput, c.top, macTotal)
		if want := (usage{used: c.want, total: macTotal}); err != nil || got != want {
			t.Errorf("%s: %+v, %v; want %+v", name, got, err, want)
		}
	}
	for _, bad := range []string{"", "Mach Virtual Memory Statistics: (page size of 16384 bytes)\nPages free: 1.\n"} {
		if got, err := macMemory(bad, topOutput, macTotal); err == nil {
			t.Errorf("%q = %+v, want an error", bad, got)
		}
	}
}

func TestAtMostEvery(t *testing.T) {
	var (
		now    = time.Now()
		reads  = int64(0)
		broken error
	)
	read := atMostEvery(15*time.Second, func() time.Time { return now }, func(context.Context) (usage, error) {
		reads++
		return usage{used: reads}, broken
	})
	for i, step := range []struct {
		after  time.Duration
		broken error
		used   int64
	}{
		{0, nil, 1}, {14 * time.Second, nil, 1}, {time.Second, nil, 2},
		{15 * time.Second, errors.New("broken"), 0}, {0, nil, 4}, {time.Second, nil, 4},
	} {
		now, broken = now.Add(step.after), step.broken
		if got, err := read(context.Background()); got.used != step.used || !errors.Is(err, step.broken) {
			t.Errorf("step %d: %+v, %v; want %d, %v", i, got, err, step.used, step.broken)
		}
	}
}
