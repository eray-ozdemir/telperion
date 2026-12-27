package estimate

import (
	"math"

	"github.com/telperiontech/telperion/apps/switchyard/internal/machines"
)

// maxSlowdown bounds the formula, and with it what one reading can do.
const maxSlowdown = 10

// prior is how many times longer a job is expected to take on a machine whose
// processors and memory are used to these parts (0 to 1), before the machine's
// own history corrects it. DESIGN.md, "Slowdown".
func prior(cpu, memory float64) float64 {
	cpu, memory = min(1, max(0, cpu)), min(1, max(0, memory))
	return min(maxSlowdown, (1+3*math.Pow(cpu, 3))*(1+3*math.Pow(memory, 8)))
}

func memoryUsed(l machines.Load) float64 {
	if l.Memory.Total <= 0 {
		return 0
	}
	return float64(l.Memory.Used) / float64(l.Memory.Total)
}

// correction learns the factor k of a machine's slowdown 1 + k × (prior − 1).
type correction struct{ measured, expected float64 }

const (
	loaded          = 1.25 // from this prior on a run says something about the slowdown
	correctionStart = 10   // expected excess at which history and formula count the same
	maxCorrection   = 5
)

// add takes a run that took ratio times the usual, begun when prior was p.
func (c *correction) add(ratio, p float64) {
	if p < loaded {
		return
	}
	c.measured += min(maxSlowdown, ratio) - 1
	c.expected += p - 1
}

func (c correction) factor() float64 {
	k := (c.measured + correctionStart) / (c.expected + correctionStart)
	return min(maxCorrection, max(0, k))
}
