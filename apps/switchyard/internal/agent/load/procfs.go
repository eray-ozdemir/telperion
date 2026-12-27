package load

import (
	"fmt"
	"strconv"
	"strings"
)

// parseStat reads the first line of Linux's /proc/stat, the time all processors
// spent: user, nice, system, idle, iowait, irq, softirq, steal. The guest times
// after them are in user already. A processor that waits for a disk is idle.
func parseStat(stat string) (times, error) {
	line, _, _ := strings.Cut(stat, "\n")
	fields := strings.Fields(line)
	if len(fields) < 5 || fields[0] != "cpu" {
		return times{}, fmt.Errorf("/proc/stat: unexpected line %q", line)
	}
	var t times
	for i, f := range fields[1:min(len(fields), 9)] {
		n, err := strconv.ParseUint(f, 10, 64)
		if err != nil {
			return times{}, fmt.Errorf("/proc/stat: %w", err)
		}
		t.total += n
		if i == 3 || i == 4 {
			t.idle += n
		}
	}
	return t, nil
}

// parseMeminfo reads /proc/meminfo. MemAvailable is what programs could still
// get: free memory, and caches that can be dropped.
func parseMeminfo(info string) (usage, error) {
	kib := map[string]int64{}
	for line := range strings.Lines(info) {
		name, value, _ := strings.Cut(line, ":")
		n, _ := strconv.ParseInt(strings.TrimSuffix(strings.TrimSpace(value), " kB"), 10, 64)
		kib[name] = n
	}
	total, available := kib["MemTotal"], kib["MemAvailable"]
	if total == 0 || available == 0 {
		return usage{}, fmt.Errorf("/proc/meminfo has no MemTotal or no MemAvailable")
	}
	return usage{used: (total - available) << 10, total: total << 10}, nil
}
