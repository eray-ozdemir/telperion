package zonedns

import (
	"hash/maphash"
	"net/netip"
	"time"
)

const (
	// How many UDP questions a second one network gets an answer to, and how
	// many at once. The sender of a UDP question can be forged, so above this
	// the reply is an empty "ask again over TCP": no larger than the question,
	// and a resolver whose network somebody else forges still gets through.
	ratePerNetwork  = 20
	burstPerNetwork = 100

	// hintsPerSecond is how many of these replies all networks together get.
	// What is above it gets nothing.
	hintsPerSecond = 10000

	// buckets is fixed, so that forged senders cannot use up memory or make
	// the search slow. Networks that fall into one bucket share its rate;
	// which ones do is another matter at each start.
	buckets = 1 << 16
)

// verdict is what a question gets.
type verdict int

const (
	answer verdict = iota
	askOverTCP
	drop
)

// limiter is a token bucket for each network's answers, and one for all
// hints to use TCP. It is for one goroutine.
type limiter struct {
	answers, hints rate
	seed           maphash.Seed
	buckets        [buckets]bucket
	allHints       bucket
}

// rate is what a bucket gets a second, and how much it holds.
type rate struct{ perSecond, burst float64 }

type bucket struct {
	at     int64 // nanoseconds; 0, long ago, makes a full bucket
	tokens float64
}

func (b *bucket) take(r rate, now time.Time) bool {
	at := now.UnixNano()
	b.tokens = min(b.tokens+time.Duration(max(at-b.at, 0)).Seconds()*r.perSecond, r.burst)
	b.at = at
	if b.tokens < 1 {
		return false
	}
	b.tokens--
	return true
}

func newLimiter() *limiter {
	return &limiter{answers: rate{ratePerNetwork, burstPerNetwork}, hints: rate{hintsPerSecond, hintsPerSecond / 10}, seed: maphash.MakeSeed()}
}

func (l *limiter) take(network netip.Prefix, now time.Time) verdict {
	switch {
	case l.buckets[maphash.Comparable(l.seed, network)%buckets].take(l.answers, now):
		return answer
	case l.allHints.take(l.hints, now):
		return askOverTCP
	}
	return drop
}

// networkOf is what one party can choose addresses from: a /24 or a /56.
func networkOf(ip netip.Addr) netip.Prefix {
	ip = ip.Unmap().WithZone("")
	bits := 24
	if ip.Is6() {
		bits = 56
	}
	p, _ := ip.Prefix(bits)
	return p
}
