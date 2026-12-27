package load

import (
	"fmt"
	"strconv"
	"strings"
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

// parseVMStat reads `vm_stat`. Used is what Activity Monitor calls it: the
// memory of apps, wired memory, and what the compressor takes. The rest is free
// or holds files, which can be dropped.
func parseVMStat(out string, total int64) (usage, error) {
	first, rest, _ := strings.Cut(out, "\n")
	_, size, _ := strings.Cut(first, "page size of ")
	size, _, _ = strings.Cut(size, " ")
	page, err := strconv.ParseInt(size, 10, 64)
	if err != nil {
		return usage{}, fmt.Errorf("vm_stat: unexpected line %q", first)
	}
	pages := map[string]int64{}
	for line := range strings.Lines(rest) {
		name, value, _ := strings.Cut(line, ":")
		if n, err := strconv.ParseInt(strings.TrimSuffix(strings.TrimSpace(value), "."), 10, 64); err == nil {
			pages[name] = n
		}
	}
	used := -pages["Pages purgeable"]
	for _, name := range []string{"Anonymous pages", "Pages wired down", "Pages occupied by compressor"} {
		n, found := pages[name]
		if !found {
			return usage{}, fmt.Errorf("vm_stat: no %q", name)
		}
		used += n
	}
	return usage{used: used * page, total: total}, nil
}
