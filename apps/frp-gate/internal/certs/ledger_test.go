package certs

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func hosts(prefix string, n int) (out []string) {
	for i := range n {
		out = append(out, fmt.Sprintf("app.%s%02d.%s", prefix, i, pc))
	}
	return out
}

func (f *fixture) ordered(want int, what string) {
	f.t.Helper()
	if n := f.ca.count(); n != want {
		f.t.Errorf("%s: %d orders, want %d", what, n, want)
	}
}

// Two sessions of one domain with more names than one certificate can have.
func TestTooManyNamesTakeNoTurns(t *testing.T) {
	f := newFixture(t)
	for range 7 * 24 * 12 { // a week
		f.want(hosts("a", 30)...)
		f.want(hosts("b", 30)...)
		f.pass(interval)
	}
	f.ordered(2, "a's names, and those of b that find room")
	if n := len(f.names(pc)); n != maxNames {
		t.Errorf("%d names", n)
	}
}

// A new name every second, with a restart after each: a crash loop too.
func TestChurnOfNames(t *testing.T) {
	f := newFixture(t)
	churn := func(n int, step time.Duration) {
		for i := range n {
			f.want(fmt.Sprintf("app.x%d.%s", i%40, pc))
			f.restart()
			f.pass(step)
		}
	}
	churn(60, time.Second)
	f.ordered(1, "in a minute")
	churn(40, 10*time.Minute)
	f.ordered(daily, "in some hours")
	if f.names(pc) == nil {
		t.Error("the certificate there is serves on")
	}
	f.pass(day)
	f.want("app.tomorrow." + pc)
	f.ordered(daily+1, "a day later")
}

// wantMany asks for n certificates of a client, each for a domain of its own.
func (f *fixture) wantMany(client string, n int) {
	f.t.Helper()
	for i := range n {
		domain := fmt.Sprintf("t%d.%s.%s", i, client, zone)
		f.m.Wanted(client, domain, []string{domain})
		f.idle()
	}
}

func TestWeeklyLimits(t *testing.T) {
	f := newFixture(t)
	f.wantMany("alice", 30)
	f.ordered(15, "one client")
	f.wantMany("bob", 30)
	f.ordered(18, "the rest is not for one other alone")
	f.restart()
	for _, client := range []string{"carol", "dave", "erin", "frank"} {
		f.wantMany(client, 30)
	}
	f.ordered(25, "all clients, also after a restart")
	f.pass(6 * day)
	f.wantMany("alice", 30)
	f.ordered(25, "six days later")
	f.pass(day)
	f.wantMany("alice", 30)
	f.ordered(40, "seven days later")
}

// Two clients who want all there is leave something for the others.
func TestTwoClientsLockNobodyOut(t *testing.T) {
	f := newFixture(t)
	for i := range 30 {
		for _, client := range []string{"alice", "bob"} {
			domain := fmt.Sprintf("t%d.%s.%s", i, client, zone)
			f.m.Wanted(client, domain, []string{domain})
			f.idle()
		}
	}
	f.ordered(15, "two clients in turns")
	f.wantMany("carol", 3)
	f.ordered(18, "a third one")
}

// While the CA or the DNS is broken for a day, orders fail. After the repair
// everybody gets a certificate within the last pause.
func TestFailuresLeaveTheWeeklyLimitAlone(t *testing.T) {
	f := newFixture(t)
	f.ca.fail(errors.New("no DNS"))
	clients := []string{"alice", "bob", "carol", "dave", "erin"}
	for range 24 * 12 {
		for _, client := range clients {
			f.wantMany(client, 1)
		}
		f.pass(interval)
	}
	perClient := f.ca.count() / len(clients)
	if perClient < 10 || perClient > 30 {
		t.Errorf("%d orders for one domain in a day", perClient)
	}
	if n := f.m.ledger.week(f.now()); n != 0 {
		t.Errorf("%d count for the week", n)
	}
	f.ca.fail(nil)
	f.wantMany("frank", 1)
	f.pass(lastPause)
	for _, client := range append(clients, "frank") {
		f.wantMany(client, 1)
		if f.names("t0."+client+"."+zone) == nil {
			t.Errorf("%s has none", client)
		}
	}
}

// Many failing domains of one client have an end too, and it is its own.
func TestFailuresOfOneClient(t *testing.T) {
	f := newFixture(t)
	f.ca.fail(errors.New("no DNS"))
	f.wantMany("alice", 80)
	f.ordered(dailyFailed, "one client")
	f.wantMany("bob", 1)
	f.ordered(dailyFailed+1, "another one")
}

// The CA made it, and only the download failed.
func TestMaybeIssuedCounts(t *testing.T) {
	f := newFixture(t)
	f.ca.fail(fmt.Errorf("%w: connection lost", errMaybeIssued))
	f.want(pc)
	if n := f.m.ledger.week(f.now()); n != 1 {
		t.Errorf("%d count for the week", n)
	}
}

func TestNoOrderWithoutDNS(t *testing.T) {
	f := newFixture(t)
	f.dns = errors.New("port taken")
	f.want(pc)
	f.ordered(0, "the DNS server does not listen")
	f.dns = nil
	f.want(pc)
	f.ordered(1, "it does")
	f.pass(61 * day)
	f.dns = errors.New("port taken")
	f.want(pc)
	f.ordered(1, "a renewal needs it too")
	if f.names(pc) == nil {
		t.Error("the old one serves on")
	}
}

// The clock was a year ahead when these were written, or somebody edited them.
func TestStrangeLedger(t *testing.T) {
	f := newFixture(t)
	f.pass(365 * day)
	f.want(pc)
	f.ca.fail(errors.New("no DNS"))
	f.m.Wanted("alice", "other."+zone, []string{"other." + zone})
	f.idle()
	f.pass(-365 * day)
	f.ca.fail(nil)
	if err := os.Remove(filepath.Join(f.dir, pc+pemSuffix)); err != nil {
		t.Fatal(err)
	}
	f.restart()
	f.want(pc)
	f.m.Wanted("alice", "other."+zone, []string{"other." + zone})
	f.idle()
	f.ordered(4, "nothing in the future blocks")

	for name, failures := range map[string]int{"negative": -5, "huge": 1 << 40} {
		domain := name + "." + zone
		f.m.ledger.Pauses[domain] = pause{Failures: failures}
		f.ca.fail(errors.New("no DNS"))
		f.m.Wanted("alice", domain, []string{domain})
		f.idle()
		if left := f.m.ledger.Pauses[domain].RetryAt.Sub(f.now()); left < firstPause || left > lastPause {
			t.Errorf("%s: pause of %v", name, left)
		}
	}
}

// At the limit a certificate is renewed, for the names it has.
func TestRenewalAtTheLimit(t *testing.T) {
	f := newFixture(t)
	f.limits = Limits{Weekly: 1, ClientWeekly: 1}
	f.restart()
	f.want(pc)
	f.pass(61 * day)
	f.m.Wanted("bob", "pc.bob."+zone, []string{"pc.bob." + zone})
	f.idle()
	f.want("app.new." + pc)
	f.ordered(3, "both, and the renewal")
	if got := f.names(pc); len(got) != 2 {
		t.Errorf("renewed for %v", got)
	}
	f.pass(week)
	f.want("app.new." + pc)
	if got := f.names(pc); len(got) != 3 {
		t.Errorf("a week later the new name is in it: %v", got)
	}
}

func TestPauseOutlivesRestart(t *testing.T) {
	f := newFixture(t)
	f.ca.fail(errors.New("no DNS"))
	f.want(pc)
	f.pass(interval)
	f.want(pc) // the second pause: 10 minutes
	f.pass(interval)
	for range 10 {
		f.restart()
		f.want(pc)
	}
	f.ordered(2, "in the pause")
	f.pass(interval)
	f.want(pc)
	f.ordered(3, "after it")
}

// What cannot be written down could be ordered again without end.
func TestNoOrderWithoutLedger(t *testing.T) {
	f := newFixture(t)
	if err := os.RemoveAll(f.dir); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(f.dir, nil, 0o600); err != nil { // a file where the folder should be
		t.Fatal(err)
	}
	f.want(pc)
	f.ordered(0, "nothing can be saved")
	if f.m.Problem() == "" {
		t.Error("nobody is told")
	}
	if err := os.Remove(f.dir); err != nil {
		t.Fatal(err)
	}
	f.m.Prune()
	if p := f.m.Problem(); p != "" {
		t.Errorf("it can be saved again: %s", p)
	}
}

func TestBrokenLedger(t *testing.T) {
	f := newFixture(t)
	f.want(pc)
	if err := os.WriteFile(filepath.Join(f.dir, ledgerFile), []byte(`{"orders":`), 0o600); err != nil {
		t.Fatal(err)
	}
	f.restart()
	if f.names(pc) == nil {
		t.Error("the certificate serves all the same")
	}
}
