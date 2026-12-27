package certs

import (
	"context"
	"crypto/x509"
	"errors"
	"log/slog"
	"strings"
	"sync"
	"time"

	"github.com/telperiontech/telperion/apps/frp-gate/internal/metrics"
)

const (
	// settle is how long an order waits for the tunnel's other proxies, which
	// frps announces one by one.
	settle = time.Second
	// orderTimeout ends an order that a CA does not answer.
	orderTimeout = 5 * time.Minute
	// maxWait is how long a handshake waits for an order. After it, Caddy
	// gets a certificate for the one name itself. It must end well before the
	// HTTP server's write timeout (30 s): without an answer Caddy refuses the
	// handshake.
	maxWait = 20 * time.Second
	// The pause after a failed order doubles from the first to the last. Let's
	// Encrypt allows five failures an hour for a name.
	firstPause = 5 * time.Minute
	lastPause  = time.Hour
	// recheck is when to ask for the renewal time again after it failed.
	recheck = 6 * time.Hour
	// forget is how long an expired certificate stays after its last use.
	forget = 24 * time.Hour
)

var errMaybeIssued = errors.New("the CA may have issued the certificate")

// Issuer gets certificates from a CA.
type Issuer interface {
	// Obtain returns a chain with its key for names. replaces is the
	// certificate it renews, or nil. The error is errMaybeIssued if the CA may
	// have made the certificate.
	Obtain(ctx context.Context, names []string, replaces *x509.Certificate) (*Certificate, error)
	// Renewal returns when the CA wants a certificate renewed, and when to
	// ask that again.
	Renewal(ctx context.Context, leaf *x509.Certificate) (renewAt, askAgain time.Time, err error)
}

// Manager keeps a certificate for every domain that tunnels use.
//
// Nothing runs on a timer: a tunnel's heartbeats say again and again that its
// domain is wanted, and each time what is missing or due is ordered. So a
// failed order is tried again, and what nobody uses is not renewed.
type Manager struct {
	Options
	files   files
	now     func() time.Time
	settle  time.Duration
	maxWait time.Duration

	mu      sync.Mutex
	domains map[string]*domain
	ledger  *ledger
}

// Options is what a Manager works with.
type Options struct {
	Zones  []string // whose DNS frp-gate serves; other domains get no certificate here
	Dir    string
	Issuer Issuer
	Limits Limits
	// DNS says why the DNS server cannot prove a name now; nil: it can.
	DNS     func() error
	Metrics *metrics.Metrics
	Log     *slog.Logger
}

type domain struct {
	cert     *Certificate // nil: none yet
	lastUsed time.Time

	order   *order // the one that is on its way
	refusal string // why the last order wanted was not made

	renewAt  time.Time // zero: not known
	askAt    time.Time // when to ask the CA for renewAt (again)
	isAsking bool
}

type order struct {
	entry entry
	names []string
	done  chan struct{}
}

// NewManager reads the certificates in o.Dir.
func NewManager(o Options) (*Manager, error) {
	m := &Manager{Options: o, files: files{o.Dir},
		now: time.Now, settle: settle, maxWait: maxWait, domains: map[string]*domain{},
		ledger: openLedger(o.Dir, o.Limits, o.Log)}
	m.notSaved(m.ledger.save(m.now())) // shows at once if it cannot be
	found, err := m.files.load(func(file string, err error) { o.Log.Warn("certificate file not used", "file", file, "err", err) })
	if err != nil {
		return nil, err
	}
	for name, cert := range found {
		m.domains[name] = &domain{cert: cert, lastUsed: m.now()}
	}
	m.countWeek()
	return m, nil
}

// Wanted says that a client's tunnel serves hosts of domainName now, and
// orders the certificate if there is none for them, or it is due, and the
// limits allow it. It never waits.
func (m *Manager) Wanted(client, domainName string, hosts []string) {
	if !m.inZone(domainName) {
		return
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	now := m.now()
	d := m.domains[domainName]
	if d == nil {
		d = &domain{}
		m.domains[domainName] = d
	}
	d.lastUsed = now
	wanted := namesFor(domainName, hosts)
	if d.order != nil {
		if !d.order.entry.Renewal {
			d.order.names = merged(d.order.names, wanted) // counts while the order still settles
		}
		return
	}
	existing := d.cert.names()
	isDue := !d.cert.validAt(now) || d.isDue(now)
	if !isDue && sameNames(merged(existing, wanted), existing) {
		m.askRenewal(domainName, d, now)
		return
	}
	if m.ledger.isPaused(domainName, now) {
		return
	}
	for _, names := range candidates(existing, wanted, isDue) {
		if m.order(client, domainName, d, names, now) {
			return
		}
	}
}

// candidates returns the names to order, the best first. A certificate that
// is due is renewed as it is where new names are not possible.
func candidates(existing, wanted []string, isDue bool) [][]string {
	if !isDue {
		return [][]string{merged(existing, wanted)}
	}
	// A full certificate makes room here for the names in use.
	out := [][]string{merged(wanted, existing)}
	if len(existing) > 0 {
		out = append(out, existing)
	}
	return out
}

// order starts an order if the limits allow it.
func (m *Manager) order(client, name string, d *domain, names []string, now time.Time) bool {
	e := entry{At: now, Client: client, Domain: name, Renewal: sameNames(names, d.cert.names())}
	refusal := m.ledger.blocks(e)
	if err := m.DNS(); err != nil {
		refusal = "the DNS server does not listen: " + err.Error()
	}
	if refusal == "" {
		if err := m.ledger.add(e); err != nil {
			refusal = "the list of orders cannot be saved: " + err.Error()
		}
	}
	if refusal != "" {
		if refusal != d.refusal { // heartbeats ask again and again
			m.Log.Warn("certificate not ordered", "client", client, "domain", name, "names", names, "reason", refusal)
		}
		d.refusal = refusal
		return false
	}
	d.refusal = ""
	m.countWeek()
	d.order = &order{entry: e, names: names, done: make(chan struct{})}
	go m.obtain(name, d, d.order)
	return true
}

// countWeek shows how much of the weekly limit is used. The caller holds mu,
// or is the only one yet.
func (m *Manager) countWeek() { m.Metrics.CertificateWeek(m.ledger.week(m.now()), m.Limits.Weekly) }

func (m *Manager) inZone(name string) bool {
	for _, z := range m.Zones {
		if name == z || strings.HasSuffix(name, "."+z) {
			return true
		}
	}
	return false
}

// isDue reports whether the certificate should be renewed: when the CA said,
// or after two thirds of its life.
func (d *domain) isDue(now time.Time) bool {
	at := d.renewAt
	if at.IsZero() {
		life := d.cert.Leaf.NotAfter.Sub(d.cert.Leaf.NotBefore)
		at = d.cert.Leaf.NotBefore.Add(life * 2 / 3)
	}
	return !now.Before(at)
}

func (m *Manager) obtain(name string, d *domain, o *order) {
	time.Sleep(m.settle)
	m.mu.Lock()
	wanted := o.names
	var replaces *x509.Certificate
	// A CA may refuse what an order says it replaces, so a second try says
	// nothing.
	if m.ledger.Pauses[name].Failures == 0 && d.cert.validAt(m.now()) {
		replaces = d.cert.Leaf
	}
	m.mu.Unlock()

	ctx, cancel := context.WithTimeout(context.Background(), orderTimeout)
	defer cancel()
	start := time.Now()
	cert, err := m.Issuer.Obtain(ctx, wanted, replaces)
	took := time.Since(start).Round(time.Millisecond)
	if err == nil {
		if saveErr := m.files.save(name, cert); saveErr != nil {
			m.Log.Error("certificate not saved, it is lost at the next start", "domain", name, "err", saveErr)
		}
	}
	m.Metrics.CertificateOrder(err == nil)

	m.mu.Lock()
	defer m.mu.Unlock()
	d.order = nil
	defer close(o.done)
	if err != nil {
		pause, saveErr := m.ledger.failed(o.entry, errors.Is(err, errMaybeIssued), m.now())
		m.notSaved(saveErr)
		m.countWeek()
		m.Log.Error("certificate not obtained", "domain", name, "names", wanted, "took", took, "next_try_in", pause, "err", err)
		return
	}
	*d = domain{cert: cert, lastUsed: d.lastUsed}
	m.notSaved(m.ledger.succeeded(name, m.now()))
	m.Log.Info("certificate obtained", "domain", name, "names", cert.names(), "took", took, "expires", cert.Leaf.NotAfter)
}

// Problem says why no certificate can be ordered or renewed at all; "" if
// nothing is known.
func (m *Manager) Problem() string {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.ledger.err != nil {
		return "certificates are neither ordered nor renewed, as the list of orders cannot be saved: " + m.ledger.err.Error()
	}
	return ""
}

func (m *Manager) notSaved(err error) {
	if err != nil {
		m.Log.Error("list of certificate orders not saved", "err", err)
	}
}

// askRenewal asks the CA in the background when the certificate is due.
func (m *Manager) askRenewal(name string, d *domain, now time.Time) {
	if d.isAsking || now.Before(d.askAt) {
		return
	}
	d.isAsking = true
	cert := d.cert
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
		defer cancel()
		renewAt, askAgain, err := m.Issuer.Renewal(ctx, cert.Leaf)
		m.mu.Lock()
		defer m.mu.Unlock()
		d.isAsking = false
		if d.cert != cert {
			return // renewed meanwhile
		}
		d.askAt = askAgain
		if err != nil {
			d.askAt = m.now().Add(recheck)
			m.Log.Debug("no renewal time from the CA", "domain", name, "err", err)
			return
		}
		d.renewAt = renewAt
	}()
}

// Find returns the certificate for a host, or nil. When it is on its way,
// Find waits for it.
func (m *Manager) Find(ctx context.Context, host string) *Certificate {
	cert, pending := m.lookup(host)
	if cert != nil || pending == nil {
		return cert
	}
	limit := time.NewTimer(m.maxWait)
	defer limit.Stop()
	select {
	case <-pending:
	case <-limit.C:
	case <-ctx.Done():
	}
	cert, _ = m.lookup(host)
	return cert
}

// lookup tries the host itself as a domain and then every domain above it.
// Without a certificate it returns the end of an order that will have one.
func (m *Manager) lookup(host string) (*Certificate, <-chan struct{}) {
	m.mu.Lock()
	defer m.mu.Unlock()
	now := m.now()
	var pending <-chan struct{}
	for name, more := host, true; more; _, name, more = strings.Cut(name, ".") {
		d := m.domains[name]
		if d == nil {
			continue
		}
		if d.cert.validAt(now) && serves(d.cert.names(), host) {
			return d.cert, nil
		}
		if pending == nil && d.order != nil && serves(d.order.names, host) {
			pending = d.order.done
		}
	}
	return nil, pending
}

// Prune forgets domains that nobody uses and whose certificate has expired.
func (m *Manager) Prune() {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.countWeek()
	now := m.now()
	if m.ledger.err != nil {
		_ = m.ledger.save(now) // perhaps it can be by now
	}
	for name, d := range m.domains {
		if d.order != nil || d.isAsking || d.cert.validAt(now) || now.Sub(d.lastUsed) < forget {
			continue
		}
		if d.cert != nil {
			if err := m.files.remove(name); err != nil {
				m.Log.Warn("expired certificate not removed", "domain", name, "err", err)
			}
		}
		delete(m.domains, name)
	}
}
