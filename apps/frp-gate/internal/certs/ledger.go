package certs

import (
	"encoding/json"
	"log/slog"
	"os"
	"path/filepath"
	"slices"
	"time"
)

const (
	ledgerFile = "orders.json"
	day        = 24 * time.Hour
	week       = 7 * day

	interval    = 5 * time.Minute // between two orders for a domain
	daily       = 5               // certificates for a domain
	dailyFailed = 50              // failed orders of a client

	// The last two fifths of the weekly limit are for clients with fewer
	// certificates than this, so that no one, nor two, can take it all.
	share = 3
)

// Limits is how many new certificates there may be in seven days. They guard
// Let's Encrypt's "New Certificates per Registered Domain", 50 in seven days,
// of which other services below the same domain need some. It is counted when
// a certificate is issued (countCertificateIssued in Boulder's ra.go), so an
// order that fails before that is not in it.
type Limits struct {
	Weekly       int // for all clients together
	ClientWeekly int
}

// entry is one order. It counts as a certificate from the start, also when a
// restart cuts it off, until it is known to have failed.
type entry struct {
	At     time.Time `json:"at"`
	Client string    `json:"client"`
	Domain string    `json:"domain"`
	// Renewal: for the names of the certificate there is. The CA's weekly
	// limit does not count these, so neither do the weekly ones here.
	Renewal bool `json:"renewal,omitempty"`
	// Failed: surely without a certificate.
	Failed bool `json:"failed,omitempty"`
}

// pause is how long a domain waits after failed orders.
type pause struct {
	Failures int       `json:"failures"`
	RetryAt  time.Time `json:"retry_at"`
}

// limit allows max orders in a window, among those that count for an order.
// A client that made fewer than share of them itself is let through.
type limit struct {
	name   string
	window time.Duration
	max    int
	share  int
	counts func(past, next entry) bool
}

func (l Limits) all() []limit {
	sameDomain := func(past, next entry) bool { return past.Domain == next.Domain }
	issued := func(past, next entry) bool { return sameDomain(past, next) && !past.Failed }
	failed := func(past, next entry) bool { return past.Client == next.Client && past.Failed }
	isNew := func(past, next entry) bool { return !past.Renewal && !next.Renewal && !past.Failed }
	ofClient := func(past, next entry) bool { return isNew(past, next) && past.Client == next.Client }
	return []limit{
		{name: "one order in 5 minutes for a domain", window: interval, max: 1, counts: sameDomain},
		{name: "5 certificates a day for a domain", window: day, max: daily, counts: issued},
		{name: "50 failed orders a day for a client", window: day, max: dailyFailed, counts: failed},
		{name: "FRP_GATE_ACME_CLIENT_WEEKLY_LIMIT", window: week, max: l.ClientWeekly, counts: ofClient},
		{name: "FRP_GATE_ACME_WEEKLY_LIMIT, whose rest is for clients with fewer than 3", window: week, max: l.Weekly - l.Weekly*2/5, share: share, counts: isNew},
		{name: "FRP_GATE_ACME_WEEKLY_LIMIT", window: week, max: l.Weekly, counts: isNew},
	}
}

// ledger remembers orders and pauses in a file: a restart, or many of them,
// must not begin the count again.
type ledger struct {
	path   string
	limits []limit
	err    error // of the last time it was saved

	Orders []entry          `json:"orders"`
	Pauses map[string]pause `json:"pauses"`
}

// openLedger reads the file. One that cannot be read counts as empty, as
// without it no certificate would be served at all.
func openLedger(dir string, limits Limits, log *slog.Logger) *ledger {
	l := &ledger{path: filepath.Join(dir, ledgerFile), limits: limits.all()}
	data, err := os.ReadFile(l.path)
	if err == nil {
		err = json.Unmarshal(data, l)
	}
	if err != nil && !os.IsNotExist(err) {
		log.Warn("list of certificate orders not read, counting from zero", "file", l.path, "err", err)
		l.Orders, l.Pauses = nil, nil
	}
	if l.Pauses == nil {
		l.Pauses = map[string]pause{}
	}
	return l
}

// blocks returns the name of the limit that does not allow the order, or "".
func (l *ledger) blocks(next entry) string {
	for _, lim := range l.limits {
		n, own := 0, 0
		for _, past := range l.Orders {
			if !within(past.At, next.At, lim.window) || !lim.counts(past, next) {
				continue
			}
			n++
			if past.Client == next.Client {
				own++
			}
		}
		if n >= lim.max && own >= lim.share {
			return lim.name
		}
	}
	return ""
}

// within reports whether at is in the window that ends now. What lies in the
// future does not count: the clock was wrong, and would block for as long.
func within(at, now time.Time, window time.Duration) bool {
	age := now.Sub(at)
	return age >= 0 && age < window
}

// add writes an order down. If that fails it does not count, and must not be
// made.
func (l *ledger) add(e entry) error {
	before := l.Orders
	l.Orders = append(slices.Clone(before), e)
	err := l.save(e.At)
	if err != nil {
		l.Orders = before
	}
	return err
}

// failed sets the domain's next pause, and returns it. isIssued says that
// there may be a certificate all the same: the order goes on counting.
func (l *ledger) failed(e entry, isIssued bool, now time.Time) (time.Duration, error) {
	if i := slices.Index(l.Orders, e); i >= 0 {
		l.Orders[i].Failed = !isIssued
	}
	failures := min(max(l.Pauses[e.Domain].Failures, 0), 10)
	length := min(firstPause<<failures, lastPause)
	l.Pauses[e.Domain] = pause{Failures: failures + 1, RetryAt: now.Add(length)}
	return length, l.save(now)
}

// isPaused reports whether a domain waits after a failure. A pause longer
// than there are any comes from a wrong clock.
func (l *ledger) isPaused(domain string, now time.Time) bool {
	left := l.Pauses[domain].RetryAt.Sub(now)
	return left > 0 && left <= lastPause
}

func (l *ledger) succeeded(domain string, now time.Time) error {
	if _, ok := l.Pauses[domain]; !ok {
		return nil
	}
	delete(l.Pauses, domain)
	return l.save(now)
}

// save forgets what no limit looks at any more, and writes the rest.
func (l *ledger) save(now time.Time) error {
	l.Orders = slices.DeleteFunc(slices.Clone(l.Orders), func(e entry) bool { return now.Sub(e.At) >= week })
	for domain, p := range l.Pauses {
		if now.Sub(p.RetryAt) >= forget {
			delete(l.Pauses, domain)
		}
	}
	data, err := json.MarshalIndent(l, "", "\t")
	if err == nil {
		err = writeSecret(l.path, data)
	}
	l.err = err
	return err
}

// week returns how many certificates count for the weekly limit now.
func (l *ledger) week(now time.Time) int {
	n := 0
	for _, e := range l.Orders {
		if !e.Renewal && !e.Failed && within(e.At, now, week) {
			n++
		}
	}
	return n
}
