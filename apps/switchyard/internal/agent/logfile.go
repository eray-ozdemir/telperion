package agent

import (
	"errors"
	"io/fs"
	"os"
)

// maxLog is the size above which a log file is put aside at the start. The
// agent logs changes only, so it takes long to get there.
const maxLog = 1 << 20

// OpenLog opens the agent's log for a system that keeps no output of a program,
// as Windows' task scheduler. A large one becomes PATH.old first.
func OpenLog(path string) (*os.File, error) {
	info, err := os.Stat(path)
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		return nil, err
	}
	if err == nil && info.Size() > maxLog {
		if err := os.Rename(path, path+".old"); err != nil {
			return nil, err
		}
	}
	return os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_APPEND, 0o644)
}
