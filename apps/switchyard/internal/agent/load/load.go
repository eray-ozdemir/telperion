// Package load measures how busy the machine is: its processors over the last
// minute, and its memory now. busy and memory are implemented per system; the
// parsing is plain Go, tested everywhere.
//
// It is the load of the host. In a container on Linux that holds too, but on
// Docker Desktop the "host" is the virtual machine the containers run in.
package load

import (
	"context"
	"errors"
	"math"
	"sync"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/machines"
)

// The processors are measured in windows without a pause between them, and the
// load is the mean of the last ones: a minute, so one spike does not decide.
const (
	firstWindow = time.Second // so that the first report need not wait long
	window      = 5 * time.Second
	kept        = 12
)

// usage is how much memory is taken, in bytes.
type usage struct{ used, total int64 }

// Meter measures while Run runs.
type Meter struct {
	busy   func(ctx context.Context, window time.Duration) (float64, error) // the busy share, 0 to 1
	memory func(context.Context) (usage, error)
	pause  func(context.Context, time.Duration) // after a failure

	measured chan struct{} // closed after the first window

	mu     sync.Mutex
	recent []float64
	usage  usage
	err    error
}

// NewMeter returns the meter of this machine.
func NewMeter() *Meter {
	return &Meter{busy: busy, memory: memory, pause: pause, measured: make(chan struct{})}
}

// Run measures until ctx ends.
func (m *Meter) Run(ctx context.Context) {
	first := sync.OnceFunc(func() { close(m.measured) })
	for next := firstWindow; ctx.Err() == nil; next = window {
		share, err := m.busy(ctx, next)
		mem, memErr := m.memory(ctx)
		if ctx.Err() != nil {
			return
		}
		err = errors.Join(err, memErr)
		m.take(share, mem, err)
		first()
		if err != nil {
			m.pause(ctx, window)
		}
	}
}

func (m *Meter) take(share float64, mem usage, err error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.usage, m.err = mem, err
	if err != nil {
		m.recent = nil // what was before the gap says nothing about now
		return
	}
	m.recent = append(m.recent, share)
	m.recent = m.recent[max(0, len(m.recent)-kept):]
}

// Read is the load now. Only the first call may have to wait, for a window.
func (m *Meter) Read(ctx context.Context) (machines.Load, error) {
	select {
	case <-m.measured:
	case <-ctx.Done():
		return machines.Load{}, ctx.Err()
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.err != nil {
		return machines.Load{}, m.err
	}
	sum := 0.0
	for _, share := range m.recent {
		sum += share
	}
	percent := math.Round(100 * sum / float64(len(m.recent)))
	return machines.Load{
		CPU:    int(min(100, max(0, percent))),
		Memory: machines.Memory{Used: min(m.usage.total, max(0, m.usage.used)), Total: m.usage.total},
	}, nil
}

func pause(ctx context.Context, d time.Duration) {
	select {
	case <-ctx.Done():
	case <-time.After(d):
	}
}

// times are counters of processor time since the machine's start, in any unit.
type times struct{ idle, total uint64 }

// between is the busy share of the window that begins now, for the systems that count.
func between(ctx context.Context, window time.Duration, read func() (times, error)) (float64, error) {
	before, err := read()
	if err != nil {
		return 0, err
	}
	pause(ctx, window)
	after, err := read()
	if err != nil {
		return 0, err
	}
	return after.since(before)
}

func (t times) since(before times) (float64, error) {
	total, idle := float64(t.total)-float64(before.total), float64(t.idle)-float64(before.idle)
	if total <= 0 {
		return 0, errors.New("the counters of processor time stand still")
	}
	return 1 - idle/total, nil
}
