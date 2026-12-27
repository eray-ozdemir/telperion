package load

import (
	"context"
	"fmt"
	"syscall"
	"time"
	"unsafe"
)

var (
	kernel32             = syscall.NewLazyDLL("kernel32.dll")
	getSystemTimes       = kernel32.NewProc("GetSystemTimes")
	globalMemoryStatusEx = kernel32.NewProc("GlobalMemoryStatusEx")
)

// busy calls GetSystemTimes. Its times include those of the virtual machines
// that Docker Desktop and WSL run, and its kernel time includes the idle time.
func busy(ctx context.Context, window time.Duration) (float64, error) {
	return between(ctx, window, func() (times, error) {
		var idle, kernel, user syscall.Filetime
		if ok, _, err := getSystemTimes.Call(uintptr(unsafe.Pointer(&idle)), uintptr(unsafe.Pointer(&kernel)), uintptr(unsafe.Pointer(&user))); ok == 0 {
			return times{}, fmt.Errorf("GetSystemTimes: %w", err)
		}
		return times{idle: ticks(idle), total: ticks(kernel) + ticks(user)}, nil
	})
}

// ticks is a duration in a FILETIME; its Nanoseconds method is for dates.
func ticks(f syscall.Filetime) uint64 { return uint64(f.HighDateTime)<<32 | uint64(f.LowDateTime) }

// memoryStatusEx is Windows' MEMORYSTATUSEX.
type memoryStatusEx struct {
	length               uint32
	memoryLoad           uint32
	totalPhys, availPhys uint64
	_                    [5]uint64 // page file, address space
}

func memory(context.Context) (usage, error) {
	var s memoryStatusEx
	s.length = uint32(unsafe.Sizeof(s))
	if ok, _, err := globalMemoryStatusEx.Call(uintptr(unsafe.Pointer(&s))); ok == 0 {
		return usage{}, fmt.Errorf("GlobalMemoryStatusEx: %w", err)
	}
	return usage{used: int64(s.totalPhys - s.availPhys), total: int64(s.totalPhys)}, nil
}
