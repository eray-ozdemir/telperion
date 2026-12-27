package zonedns

import (
	"context"
	"io"
	"log/slog"
	"net/netip"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/miekg/dns"

	"github.com/telperiontech/telperion/libs/go-kit/ratelimit"
)

func start(t *testing.T, change ...func(*Server)) (*Server, *Zones) {
	t.Helper()
	zones := New([]string{"dev.example.com", "dev.example.net"}, "ns.gate.example.com",
		[]netip.Addr{netip.MustParseAddr("203.0.113.7"), netip.MustParseAddr("2001:db8::7")}, 1)
	srv, err := Listen("127.0.0.1:0", zones, nil, slog.New(slog.NewTextHandler(io.Discard, nil)))
	if err != nil {
		t.Fatal(err)
	}
	for _, c := range change {
		c(srv)
	}
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan error, 1)
	go func() { done <- srv.Run(ctx) }()
	t.Cleanup(func() {
		cancel()
		if err := <-done; err != nil {
			t.Errorf("Run: %v", err)
		}
	})
	return srv, zones
}

func ask(t *testing.T, srv *Server, network, name string, qtype uint16, change ...func(*dns.Msg)) *dns.Msg {
	t.Helper()
	q := new(dns.Msg)
	q.SetQuestion(name, qtype)
	for _, c := range change {
		c(q)
	}
	r, _, err := (&dns.Client{Net: network, Timeout: 2 * time.Second}).Exchange(q, srv.Addr())
	if err != nil {
		t.Fatalf("%s %s: %v", network, name, err)
	}
	return r
}

func TestAnswers(t *testing.T) {
	srv, zones := start(t)
	zones.AddTXT("_acme-challenge.pc.alice.dev.example.com", "one")
	zones.AddTXT("_acme-challenge.pc.alice.dev.example.com", "two")

	for _, network := range []string{"udp", "tcp"} {
		for _, c := range []struct {
			name  string
			qtype uint16
			want  []string // the last field of each answer
		}{
			{"api.pc.alice.dev.example.com.", dns.TypeA, []string{"203.0.113.7"}},
			{"dev.example.net.", dns.TypeA, []string{"203.0.113.7"}},
			{"x.dev.example.com.", dns.TypeAAAA, []string{"2001:db8::7"}},
			{"dev.example.com.", dns.TypeNS, []string{"ns.gate.example.com."}},
			{"_acme-challenge.pc.alice.dev.example.com.", dns.TypeTXT, []string{`"one"`, `"two"`}},
			// Resolvers mix upper and lower case to make forged answers harder.
			{"_AcMe-chaLLenge.pc.Alice.dev.example.com.", dns.TypeTXT, []string{`"one"`, `"two"`}},
		} {
			r := ask(t, srv, network, c.name, c.qtype)
			var got []string
			for _, rr := range r.Answer {
				f := strings.Fields(rr.String())
				got = append(got, f[len(f)-1])
				if rr.Header().Name != c.name {
					t.Errorf("%s: the answer is for %s", c.name, rr.Header().Name)
				}
			}
			if r.Rcode != dns.RcodeSuccess || !r.Authoritative || r.RecursionAvailable || !slices.Equal(got, c.want) {
				t.Errorf("%s %s %s: got %v, want %v\n%v", network, c.name, dns.TypeToString[c.qtype], got, c.want, r)
			}
		}
	}

	zones.RemoveTXT("_acme-challenge.pc.alice.dev.example.com", "one")
	if r := ask(t, srv, "udp", "_acme-challenge.pc.alice.dev.example.com.", dns.TypeTXT); len(r.Answer) != 1 {
		t.Errorf("one value should be left: %v", r)
	}
}

// A name without the type asked for exists all the same: NXDOMAIN would tell
// a resolver that nothing is below it either.
func TestNoSuchRecord(t *testing.T) {
	srv, _ := start(t)
	for _, qtype := range []uint16{dns.TypeTXT, dns.TypeCAA, dns.TypeNS, dns.TypeSOA, dns.TypeHTTPS} {
		r := ask(t, srv, "udp", "pc.alice.dev.example.com.", qtype)
		if r.Rcode != dns.RcodeSuccess || len(r.Answer) != 0 || len(r.Ns) != 1 {
			t.Fatalf("%s: %v", dns.TypeToString[qtype], r)
		}
		if soa, ok := r.Ns[0].(*dns.SOA); !ok || soa.Hdr.Name != "dev.example.com." {
			t.Errorf("%s: authority is %v", dns.TypeToString[qtype], r.Ns[0])
		}
	}
	if r := ask(t, srv, "udp", "dev.example.com.", dns.TypeSOA); len(r.Answer) != 1 {
		t.Errorf("SOA of the zone: %v", r)
	}
}

func TestRefuses(t *testing.T) {
	srv, _ := start(t)
	for name, r := range map[string]*dns.Msg{
		"another domain":    ask(t, srv, "udp", "example.org.", dns.TypeA),
		"the parent":        ask(t, srv, "udp", "example.com.", dns.TypeA),
		"a similar name":    ask(t, srv, "udp", "xdev.example.com.", dns.TypeA),
		"ANY":               ask(t, srv, "udp", "dev.example.com.", dns.TypeANY),
		"a transfer":        ask(t, srv, "tcp", "dev.example.com.", dns.TypeAXFR),
		"another class":     ask(t, srv, "udp", "dev.example.com.", dns.TypeA, func(m *dns.Msg) { m.Question[0].Qclass = dns.ClassCHAOS }),
		"recursion, please": ask(t, srv, "udp", "www.example.org.", dns.TypeA, func(m *dns.Msg) { m.RecursionDesired = true }),
	} {
		if r.Rcode != dns.RcodeRefused || len(r.Answer)+len(r.Ns) != 0 || r.Authoritative {
			t.Errorf("%s: %v", name, r)
		}
	}
	if r := ask(t, srv, "udp", "dev.example.com.", dns.TypeSOA, func(m *dns.Msg) { m.Opcode = dns.OpcodeUpdate }); r.Rcode != dns.RcodeNotImplemented {
		t.Errorf("update: %v", r)
	}
	if r := ask(t, srv, "udp", "dev.example.com.", dns.TypeA, func(m *dns.Msg) { m.SetEdns0(1232, false); m.IsEdns0().SetVersion(1) }); r.Rcode != dns.RcodeBadVers {
		t.Errorf("EDNS version 1: %v", r)
	}
}

func TestLongAnswerGoesOverTCP(t *testing.T) {
	srv, zones := start(t)
	for i := range 40 {
		zones.AddTXT("_acme-challenge.dev.example.com", strings.Repeat("x", 42)+string(rune('a'+i%26)))
	}
	if r := ask(t, srv, "udp", "_acme-challenge.dev.example.com.", dns.TypeTXT); !r.Truncated || size(r) > dns.MinMsgSize {
		t.Errorf("without EDNS: truncated %v, %d bytes", r.Truncated, size(r))
	}
	if r := ask(t, srv, "udp", "_acme-challenge.dev.example.com.", dns.TypeTXT, func(m *dns.Msg) { m.SetEdns0(4096, false) }); !r.Truncated || size(r) > maxUDP {
		t.Errorf("with EDNS: truncated %v, %d bytes", r.Truncated, size(r))
	}
	if r := ask(t, srv, "tcp", "_acme-challenge.dev.example.com.", dns.TypeTXT); r.Truncated || len(r.Answer) != 40 {
		t.Errorf("TCP: truncated %v, %d answers", r.Truncated, len(r.Answer))
	}
}

func TestRateLimit(t *testing.T) {
	srv, _ := start(t, func(s *Server) { s.limiter = &ratelimit.Limiter{Rate: 0.001, Burst: 2} })
	for i, limited := range []bool{false, false, true, true} {
		r := ask(t, srv, "udp", "dev.example.com.", dns.TypeA)
		if r.Truncated != limited || (len(r.Answer) == 0) != limited {
			t.Errorf("question %d: %v", i, r)
		}
	}
	if r := ask(t, srv, "tcp", "dev.example.com.", dns.TypeA); len(r.Answer) != 1 {
		t.Errorf("TCP is not limited: %v", r)
	}
}

// size is how long a message was on the way: with its names compressed.
func size(m *dns.Msg) int {
	m.Compress = true
	return m.Len()
}
