package estimate

import "slices"

// quantile is the value below which the part q of all lies; the lower one of two.
// all must not be empty, and is not changed.
func quantile(all []float64, q float64) float64 {
	sorted := slices.Sorted(slices.Values(all))
	return sorted[int(q*float64(len(sorted)-1))]
}

// median of all, which must not be empty: the mean of the middle two if there are two.
func median(all []float64) float64 {
	sorted := slices.Sorted(slices.Values(all))
	n := len(sorted)
	return (sorted[(n-1)/2] + sorted[n/2]) / 2
}
