package load

import (
	"context"
	"os"
	"time"
)

// busy reads procfs, which shows a container the host's processors too.
func busy(ctx context.Context, window time.Duration) (float64, error) {
	return between(ctx, window, func() (times, error) {
		b, err := os.ReadFile("/proc/stat")
		if err != nil {
			return times{}, err
		}
		return parseStat(string(b))
	})
}

func memory(context.Context) (usage, error) {
	b, err := os.ReadFile("/proc/meminfo")
	if err != nil {
		return usage{}, err
	}
	return parseMeminfo(string(b))
}
