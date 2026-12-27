package certs

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/x509"
	"encoding/pem"
	"errors"
	"io"
	"log/slog"
	"math/big"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"sync"
	"testing"
	"time"
)

const (
	zone = "dev.example.com"
	pc   = "pc.alice.dev.example.com"
)

// ca signs what it is asked for.
type ca struct {
	t       *testing.T
	now     func() time.Time
	renewAt time.Time // zero: no ARI
	hold    chan struct{}

	mu       sync.Mutex
	err      error
	orders   [][]string
	replaced []*x509.Certificate
}

func (c *ca) Obtain(ctx context.Context, names []string, replaces *x509.Certificate) (*Certificate, error) {
	if c.hold != nil {
		<-c.hold
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	c.orders = append(c.orders, names)
	c.replaced = append(c.replaced, replaces)
	if c.err != nil {
		return nil, c.err
	}
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return nil, err
	}
	leaf := &x509.Certificate{SerialNumber: big.NewInt(int64(len(c.orders))), DNSNames: names,
		NotBefore: c.now().Add(-time.Hour), NotAfter: c.now().Add(90 * 24 * time.Hour)}
	der, err := x509.CreateCertificate(rand.Reader, leaf, leaf, key.Public(), key)
	if err != nil {
		return nil, err
	}
	keyPEM, err := encodeKey(key)
	if err != nil {
		return nil, err
	}
	return Parse(append(pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der}), keyPEM...))
}

func (c *ca) Renewal(context.Context, *x509.Certificate) (time.Time, time.Time, error) {
	if c.renewAt.IsZero() {
		return time.Time{}, time.Time{}, errors.New("no ARI")
	}
	return c.renewAt, c.now().Add(time.Hour), nil
}

func (c *ca) fail(err error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.err = err
}

func (c *ca) count() int {
	c.mu.Lock()
	defer c.mu.Unlock()
	return len(c.orders)
}

type fixture struct {
	t   *testing.T
	dir string
	ca  *ca
	m   *Manager

	mu    sync.Mutex
	clock time.Time
}

func newFixture(t *testing.T) *fixture {
	f := &fixture{t: t, dir: filepath.Join(t.TempDir(), "ca"), clock: time.Now()}
	f.ca = &ca{t: t, now: f.now}
	f.restart()
	return f
}

func (f *fixture) now() time.Time {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.clock
}

func (f *fixture) pass(d time.Duration) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.clock = f.clock.Add(d)
}

func (f *fixture) restart() {
	f.t.Helper()
	m, err := NewManager([]string{zone}, f.dir, f.ca, nil, slog.New(slog.NewTextHandler(io.Discard, nil)))
	if err != nil {
		f.t.Fatal(err)
	}
	m.now, m.settle, m.maxWait = f.now, 20*time.Millisecond, 5*time.Second
	f.m = m
}

// idle waits until nothing is on its way.
func (f *fixture) idle() {
	f.t.Helper()
	for range 500 {
		f.m.mu.Lock()
		busy := false
		for _, d := range f.m.domains {
			busy = busy || d.order != nil || d.isAsking
		}
		f.m.mu.Unlock()
		if !busy {
			return
		}
		time.Sleep(5 * time.Millisecond)
	}
	f.t.Fatal("still busy")
}

func (f *fixture) want(hosts ...string) {
	f.t.Helper()
	f.m.Wanted(pc, hosts)
	f.idle()
}

func (f *fixture) names(host string) []string {
	return f.m.Find(context.Background(), host).names()
}

func TestOneCertificateForAllNames(t *testing.T) {
	f := newFixture(t)
	// frps announces the proxies one by one.
	f.m.Wanted(pc, []string{pc})
	f.m.Wanted(pc, []string{"api." + pc})
	f.m.Wanted(pc, []string{"calendar.shop." + pc})
	want := []string{pc, "*." + pc, "*.shop." + pc}
	// The first request does not wait for the order to settle: it waits for the certificate.
	if got := f.names("api." + pc); len(got) != 3 {
		t.Fatalf("first request got %v", got)
	}
	f.idle()
	for _, host := range []string{pc, "api." + pc, "never-seen." + pc, "calendar.shop." + pc} {
		got := f.names(host)
		slices.Sort(got)
		sorted := slices.Sorted(slices.Values(want))
		if !slices.Equal(got, sorted) {
			t.Errorf("%s: got %v, want %v", host, got, sorted)
		}
	}
	for _, host := range []string{"a.b." + pc, "alice.dev.example.com", "pc.bob.dev.example.com", "example.org"} {
		if got := f.names(host); got != nil {
			t.Errorf("%s: got %v", host, got)
		}
	}
	f.want(pc, "api."+pc)
	f.restart()
	f.want(pc)
	if n := f.ca.count(); n != 1 || f.names(pc) == nil {
		t.Errorf("%d orders, also after a restart; want 1", n)
	}
}

func TestDomainOutsideTheZones(t *testing.T) {
	f := newFixture(t)
	f.m.Wanted("pc.alice.example.org", []string{"pc.alice.example.org"})
	f.m.Wanted("pcdev.example.com", []string{"pcdev.example.com"})
	f.idle()
	if n := f.ca.count(); n != 0 {
		t.Errorf("%d orders", n)
	}
}

func TestDomainBelowAnother(t *testing.T) {
	f := newFixture(t)
	f.want(pc)
	tree := "tree." + pc
	// While the worktree's own certificate is on its way, *.D of the main one serves its first name.
	f.ca.hold = make(chan struct{})
	f.m.Wanted(tree, []string{tree})
	if got := f.names(tree); !slices.Contains(got, "*."+pc) {
		t.Errorf("got %v", got)
	}
	close(f.ca.hold)
	f.idle()
	if got := f.names("api." + tree); !slices.Contains(got, "*."+tree) {
		t.Errorf("got %v", got)
	}
}

// Two tunnels with one domain and other names must not take turns.
func TestNamesAreKept(t *testing.T) {
	f := newFixture(t)
	for range 3 {
		f.want("x.one." + pc)
		f.want("x.two." + pc)
	}
	if n := f.ca.count(); n != 2 || len(f.names(pc)) != 4 {
		t.Errorf("%d orders, names %v", n, f.names(pc))
	}
}

func TestFailureIsTriedAgainLater(t *testing.T) {
	f := newFixture(t)
	f.ca.fail(errors.New("no DNS"))
	f.want(pc)
	if f.names(pc) != nil {
		t.Error("there is no certificate")
	}
	f.want(pc)
	if n := f.ca.count(); n != 1 {
		t.Errorf("%d orders at once", n)
	}
	f.pass(firstPause)
	f.want(pc)
	f.pass(firstPause)
	f.want(pc)
	if n := f.ca.count(); n != 2 {
		t.Errorf("%d orders: the second pause is longer", n)
	}
	f.ca.fail(nil)
	f.pass(firstPause)
	f.want(pc)
	if f.names(pc) == nil {
		t.Error("the third try works")
	}
}

func TestRenewal(t *testing.T) {
	for name, c := range map[string]struct {
		ari, after time.Duration
	}{
		"when the CA says":             {ari: 10 * 24 * time.Hour, after: 11 * 24 * time.Hour},
		"without ARI after two thirds": {after: 61 * 24 * time.Hour},
	} {
		t.Run(name, func(t *testing.T) {
			f := newFixture(t)
			if c.ari > 0 {
				f.ca.renewAt = f.now().Add(c.ari)
			}
			f.want(pc)
			f.want(pc) // asks for the time
			f.pass(c.after - 2*24*time.Hour)
			f.want(pc)
			if n := f.ca.count(); n != 1 {
				t.Fatalf("%d orders before it is due", n)
			}
			f.pass(2 * 24 * time.Hour)
			if n := f.ca.count(); n != 1 {
				t.Fatal("renewed without use")
			}
			f.ca.fail(errors.New("refused"))
			f.want(pc)
			if f.names(pc) == nil {
				t.Error("the old one serves while the new one fails")
			}
			f.ca.fail(nil)
			f.pass(firstPause)
			f.want(pc)
			f.ca.mu.Lock()
			defer f.ca.mu.Unlock()
			if len(f.ca.orders) != 3 || f.ca.replaced[1] == nil || f.ca.replaced[2] != nil {
				t.Errorf("%d orders, replacing %v", len(f.ca.orders), f.ca.replaced)
			}
		})
	}
}

func TestExpired(t *testing.T) {
	f := newFixture(t)
	f.want(pc)
	f.m.Prune()
	if f.names(pc) == nil {
		t.Fatal("pruned while it is valid")
	}
	f.pass(91 * 24 * time.Hour)
	if f.names(pc) != nil {
		t.Error("served after its end")
	}
	f.m.Prune()
	if files, _ := os.ReadDir(f.dir); len(files) != 0 {
		t.Errorf("left: %v", files)
	}
	f.want(pc)
	if f.names(pc) == nil {
		t.Error("used again: a new one")
	}
}

func TestWaitHasAnEnd(t *testing.T) {
	f := newFixture(t)
	f.ca.hold = make(chan struct{})
	f.m.maxWait = 30 * time.Millisecond
	f.m.Wanted(pc, []string{pc})
	if f.names(pc) != nil {
		t.Error("nothing is there yet")
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	f.m.maxWait = time.Minute
	if f.m.Find(ctx, pc) != nil {
		t.Error("the asker is gone")
	}
	close(f.ca.hold)
	f.idle()
}

func TestFiles(t *testing.T) {
	f := newFixture(t)
	f.want(pc)
	info, err := os.Stat(filepath.Join(f.dir, pc+".pem"))
	if err != nil {
		t.Fatal(err)
	}
	if runtime.GOOS != "windows" && info.Mode().Perm() != 0o600 {
		t.Errorf("mode %v", info.Mode())
	}
	if err := os.WriteFile(filepath.Join(f.dir, "broken."+zone+".pem"), []byte("nothing"), 0o600); err != nil {
		t.Fatal(err)
	}
	f.restart()
	if f.names(pc) == nil {
		t.Error("one broken file must not hide the others")
	}
}

func TestHandler(t *testing.T) {
	f := newFixture(t)
	f.want(pc)
	h := &Handler{Manager: f.m}
	for name, want := range map[string]int{"api." + pc: 200, "API." + pc: 200, "example.org": 204, "": 204, "../account": 204} {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, httptest.NewRequest("GET", "/tls/certificate?server_name="+name, nil))
		if rec.Code != want {
			t.Errorf("%q: %d", name, rec.Code)
		}
		if _, err := Parse(rec.Body.Bytes()); (err == nil) != (want == 200) {
			t.Errorf("%q: body: %v", name, err)
		}
	}
}

func TestDir(t *testing.T) {
	real, staging := Dir("/data", "https://ca.example.com/directory"), Dir("/data", "https://staging.example.com:14000/dir")
	if filepath.Base(real) != "ca.example.com_directory" || filepath.Base(staging) != "staging.example.com_14000_dir" {
		t.Errorf("%s, %s", real, staging)
	}
}

func TestNamesHaveALimit(t *testing.T) {
	var hosts []string
	for i := range 80 {
		hosts = append(hosts, "x."+string(rune('a'+i%26))+string(rune('a'+i/26))+"."+pc)
	}
	wanted := namesFor(pc, hosts)
	got := merged(wanted, nil)
	if len(got) != maxNames || got[0] != pc || got[1] != "*."+pc || !covers(got, wanted) {
		t.Errorf("%d names", len(got))
	}
}
