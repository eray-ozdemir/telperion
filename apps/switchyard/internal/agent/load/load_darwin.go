package load

import (
	"context"
	"fmt"
	"os/exec"
	"strconv"
	"time"

	"golang.org/x/sys/unix"
)

// patience is how much longer than it should a program may take. A report
// waits for the first window, so nothing here may hang.
const patience = 5 * time.Second

// output runs a program of the system, by its full path: a launchd job has a short PATH.
func output(ctx context.Context, limit time.Duration, path string, args ...string) (string, error) {
	ctx, cancel := context.WithTimeout(ctx, limit)
	defer cancel()
	out, err := exec.CommandContext(ctx, path, args...).Output()
	if err != nil {
		return "", fmt.Errorf("%s: %w", path, err)
	}
	return string(out), nil
}

// busy asks iostat, which itself waits for the window: the kernel's counters
// can only be read with cgo.
func busy(ctx context.Context, window time.Duration) (float64, error) {
	out, err := output(ctx, window+patience, "/usr/sbin/iostat", "-n", "0", "-c", "2", "-w", strconv.Itoa(int(window.Seconds())))
	if err != nil {
		return 0, err
	}
	return parseIostat(out)
}

// memory is measured for every report, not after every window: top takes about
// 0.3 s of one processor, most of it to look at each process.
var memory = atMostEvery(reportEvery, time.Now, measureMemory)

const reportEvery = 15 * time.Second

func measureMemory(ctx context.Context) (usage, error) {
	total, err := unix.SysctlUint64("hw.memsize")
	if err != nil {
		return usage{}, fmt.Errorf("hw.memsize: %w", err)
	}
	vmStat, err := output(ctx, patience, "/usr/bin/vm_stat")
	if err != nil {
		return usage{}, err
	}
	// top may see the processes of all users. Without it macMemory does with vm_stat.
	top, _ := output(ctx, patience, "/usr/bin/top", "-l", "1", "-stats", "mem,cmprs")
	return macMemory(vmStat, top, int64(total))
}
