package load

import (
	"context"
	"errors"
	"math"
	"testing"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/machines"
)

func near(a, b float64) bool { return math.Abs(a-b) < 1e-9 }

func TestParseStat(t *testing.T) {
	before, err := parseStat("cpu  100 0 100 700 100 0 0 0 50 0\ncpu0 1 2 3 4\n")
	if err != nil {
		t.Fatal(err)
	}
	after, err := parseStat("cpu  160 0 120 710 110 0 0 0 99 0\n")
	if err != nil {
		t.Fatal(err)
	}
	// 100 ticks went by, 10 of them idle and 10 waiting for a disk.
	if got, err := after.since(before); err != nil || !near(got, 0.8) {
		t.Errorf("busy = %v, %v; want 0.8", got, err)
	}
	if _, err := after.since(after); err == nil {
		t.Error("counters that stand still are a load")
	}
	for _, bad := range []string{"", "cpu 1 2", "cpu a b c d e", "intr 1 2 3 4 5"} {
		if got, err := parseStat(bad); err == nil {
			t.Errorf("%q = %+v, want an error", bad, got)
		}
	}
}

func TestParseMeminfo(t *testing.T) {
	got, err := parseMeminfo("MemTotal:       16000 kB\nMemFree:          100 kB\nMemAvailable:    4000 kB\nHugePages_Total:       0\n")
	if want := (usage{used: 12000 << 10, total: 16000 << 10}); err != nil || got != want {
		t.Errorf("memory = %+v, %v; want %+v", got, err, want)
	}
	if _, err := parseMeminfo("MemTotal: 16000 kB\n"); err == nil {
		t.Error("no error without MemAvailable")
	}
}

func TestParseIostat(t *testing.T) {
	const head = "      cpu    load average\n us sy id   1m   5m   15m\n  4  2 94  5.19 3.39 2.66\n"
	for line, want := range map[string]float64{
		" 19  2 79  5.02 3.38 2.66": 0.21, "  0  0100  0.02 0.38 0.66": 0, "100  0  0 25.02 3.38 2.66": 1, "  0100  0 25.02 3.38 2.66": 1,
	} {
		if got, err := parseIostat(head + line + "\n"); err != nil || !near(got, want) {
			t.Errorf("%q = %v, %v; want %v", line, got, err, want)
		}
	}
	// Without the second line it is the load since the machine's start.
	for _, bad := range []string{"", head, head + "usage\n", head + " us sy id   1m\n"} {
		if got, err := parseIostat(bad); err == nil {
			t.Errorf("%q = %v, want an error", bad, got)
		}
	}
}

func TestParseVMStat(t *testing.T) {
	const out = `Mach Virtual Memory Statistics: (page size of 16384 bytes)
Pages free:                                  1000.
Pages wired down:                             200.
Pages purgeable:                               50.
"Translation faults":                   571842362.
File-backed pages:                            900.
Anonymous pages:                              800.
Pages stored in compressor:                   700.
Pages occupied by compressor:                  50.
`
	got, err := parseVMStat(out, 1<<30)
	if want := (usage{used: 1000 * 16384, total: 1 << 30}); err != nil || got != want {
		t.Errorf("memory = %+v, %v; want %+v", got, err, want)
	}
	for _, bad := range []string{"", "Mach Virtual Memory Statistics: (page size of 16384 bytes)\nPages free: 1.\n"} {
		if got, err := parseVMStat(bad, 1); err == nil {
			t.Errorf("%q = %+v, want an error", bad, got)
		}
	}
}

// scripted is a meter that measures these shares, one per window, and then no more;
// a negative one is a failure.
func scripted(shares ...float64) (m *Meter, run func()) {
	ctx, cancel := context.WithCancel(context.Background())
	m = &Meter{
		busy: func(context.Context, time.Duration) (float64, error) {
			if len(shares) == 0 {
				cancel()
				return 0, ctx.Err()
			}
			share := shares[0]
			shares = shares[1:]
			if share < 0 {
				return 0, errors.New("broken")
			}
			return share, nil
		},
		memory:   func(context.Context) (usage, error) { return usage{used: 3, total: 4}, nil },
		pause:    func(context.Context, time.Duration) {},
		measured: make(chan struct{}),
	}
	return m, func() { m.Run(ctx) }
}

func TestMeterSmooths(t *testing.T) {
	quietThenSpike := make([]float64, kept+3)
	for i := range quietThenSpike {
		quietThenSpike[i] = 0.10
	}
	quietThenSpike[0], quietThenSpike[len(quietThenSpike)-1] = 1, 0.94 // the first is forgotten
	for name, c := range map[string]struct {
		shares []float64
		want   int
	}{
		"one window": {[]float64{0.424}, 42}, "a spike": {quietThenSpike, 17},
		"after a gap": {[]float64{1, 1, -1, 0.2, 0.4}, 30}, "out of range": {[]float64{1.2}, 100},
	} {
		m, run := scripted(c.shares...)
		run()
		want := machines.Load{CPU: c.want, Memory: machines.Memory{Used: 3, Total: 4}}
		if got, err := m.Read(context.Background()); err != nil || got != want {
			t.Errorf("%s: %+v, %v; want %+v", name, got, err, want)
		}
	}
	m, run := scripted(0.5, -1)
	run()
	if got, err := m.Read(context.Background()); err == nil {
		t.Errorf("after a failure: %+v, want the error", got)
	}
}

func TestReadWaitsForTheFirstWindowOnly(t *testing.T) {
	m, _ := scripted()
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := m.Read(ctx); !errors.Is(err, context.Canceled) {
		t.Errorf("err = %v, want it to wait until the context ends", err)
	}
}

// The real thing, on whatever system the tests run.
func TestThisMachine(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	m := NewMeter()
	go m.Run(ctx)
	got, err := m.Read(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if err := got.Validate(); err != nil || got.Memory.Used == 0 {
		t.Errorf("load = %+v, %v", got, err)
	}
}
