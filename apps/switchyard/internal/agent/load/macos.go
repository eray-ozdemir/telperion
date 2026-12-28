package load

import (
	"context"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"sync"
	"time"
)

// parseIostat reads the last line of `iostat -n 0 -c 2`, the time since the
// line before it. It begins with the percentages of user, system and idle time,
// each three characters wide, with nothing between them when one is 100:
//
//	     cpu    load average
//	us sy id   1m   5m   15m
//	 4  2 94  5.19 3.39 2.66
//	 0  0100  5.02 3.38 2.66
func parseIostat(out string) (float64, error) {
	lines := strings.Split(strings.TrimRight(out, "\n"), "\n")
	last := lines[len(lines)-1]
	if len(lines) < 4 || len(last) < 9 {
		return 0, fmt.Errorf("iostat: unexpected output %q", out)
	}
	idle, err := strconv.Atoi(strings.TrimSpace(last[6:9]))
	if err != nil {
		return 0, fmt.Errorf("iostat: unexpected line %q", last)
	}
	return 1 - float64(idle)/100, nil
}

// macMemory is the memory in use, from `vm_stat` and `top -l 1 -stats mem,cmprs`:
//
//	min(anonymous - purgeable, what the processes hold) + wired + compressor
//
// Without the processes this is what Activity Monitor calls used. But anonymous
// pages also count what a program has given back and the kernel has not taken yet,
// and the virtual machine of Docker Desktop can give back most of a Mac's memory.
// Those pages are free to whoever asks. They are in no process's footprint, so the
// footprints say how much of the anonymous memory is needed. The kernel's wired
// memory is not in them, and what the compressor took is subtracted.
//
// If top's output cannot be read, the anonymous pages count in full: too much
// rather than nothing.
func macMemory(vmStat, top string, total int64) (usage, error) {
	pages, err := parseVMStat(vmStat)
	if err != nil {
		return usage{}, err
	}
	held, err := parseTop(top)
	if err != nil {
		held = pages.anonymous
	}
	return usage{used: min(pages.anonymous, held) + pages.kernel, total: total}, nil
}

// vmPages is what is in use according to vm_stat, in bytes. The rest is free or
// holds files, which can be dropped.
type vmPages struct {
	anonymous int64 // of programs, without what they allow to be purged
	kernel    int64 // wired, and what the compressor takes
}

func parseVMStat(out string) (vmPages, error) {
	first, rest, _ := strings.Cut(out, "\n")
	_, size, _ := strings.Cut(first, "page size of ")
	size, _, _ = strings.Cut(size, " ")
	page, err := strconv.ParseInt(size, 10, 64)
	if err != nil {
		return vmPages{}, fmt.Errorf("vm_stat: unexpected line %q", first)
	}
	pages := map[string]int64{}
	for line := range strings.Lines(rest) {
		name, value, _ := strings.Cut(line, ":")
		if n, err := strconv.ParseInt(strings.TrimSuffix(strings.TrimSpace(value), "."), 10, 64); err == nil {
			pages[name] = n
		}
	}
	for _, name := range []string{"Anonymous pages", "Pages wired down", "Pages occupied by compressor"} {
		if _, found := pages[name]; !found {
			return vmPages{}, fmt.Errorf("vm_stat: no %q", name)
		}
	}
	return vmPages{
		anonymous: page * (pages["Anonymous pages"] - pages["Pages purgeable"]),
		kernel:    page * (pages["Pages wired down"] + pages["Pages occupied by compressor"]),
	}, nil
}

// parseTop adds up the footprints of all processes, without the part that is
// compressed. A line it does not know is an error, as the sum would be too small.
func parseTop(out string) (int64, error) {
	_, table, found := strings.Cut(out, "\nMEM")
	header, rows, _ := strings.Cut(table, "\n")
	if !found || strings.TrimSpace(header) != "CMPRS" || strings.TrimSpace(rows) == "" {
		return 0, errors.New("top: no table of processes")
	}
	held := int64(0)
	for row := range strings.Lines(rows) {
		fields := strings.Fields(row)
		if len(fields) != 2 {
			return 0, fmt.Errorf("top: unexpected line %q", row)
		}
		footprint, err := parseTopSize(fields[0])
		compressed, compressedErr := parseTopSize(fields[1])
		if err := errors.Join(err, compressedErr); err != nil {
			return 0, err
		}
		held += max(0, footprint-compressed)
	}
	return held, nil
}

// parseTopSize reads a size as top writes it, at most four digits and a unit: 9872K, 11G.
func parseTopSize(text string) (int64, error) {
	digits := strings.TrimRight(text, "BKMGT")
	shift, known := map[string]int{"B": 0, "K": 10, "M": 20, "G": 30, "T": 40}[text[len(digits):]]
	n, err := strconv.ParseInt(digits, 10, 64)
	if err != nil || !known {
		return 0, fmt.Errorf("top: unexpected size %q", text)
	}
	return n << shift, nil
}

// atMostEvery keeps what read gave for a while, as top is not for free. An error is not kept.
func atMostEvery(age time.Duration, now func() time.Time, read func(context.Context) (usage, error)) func(context.Context) (usage, error) {
	var (
		mu   sync.Mutex
		last usage
		at   time.Time
	)
	return func(ctx context.Context) (usage, error) {
		mu.Lock()
		defer mu.Unlock()
		if !at.IsZero() && now().Sub(at) < age {
			return last, nil
		}
		got, err := read(ctx)
		if err != nil {
			return usage{}, err
		}
		last, at = got, now()
		return got, nil
	}
}
