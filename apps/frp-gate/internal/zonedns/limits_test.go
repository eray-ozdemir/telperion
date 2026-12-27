package zonedns

import (
	"bytes"
	"context"
	"encoding/binary"
	"errors"
	"io"
	"log/slog"
	"net"
	"net/netip"
	"runtime"
	"testing"
	"time"

	"github.com/miekg/dns"
)

func TestRateLimit(t *testing.T) {
	srv, _ := start(t, func(s *Server) {
		s.limiter.answers = rate{0.001, 2}
		s.limiter.hints = rate{0.001, 2}
	})
	for i, limited := range []bool{false, false, true, true} {
		r := ask(t, srv, "udp", "dev.example.com.", dns.TypeA)
		if r.Truncated != limited || (len(r.Answer) == 0) != limited {
			t.Errorf("question %d: %v", i, r)
		}
	}
	q := new(dns.Msg).SetQuestion("dev.example.com.", dns.TypeA)
	if r, _, err := (&dns.Client{Timeout: 200 * time.Millisecond}).Exchange(q, srv.Addr()); err == nil {
		t.Errorf("above the cap for all there is no answer: %v", r)
	}
	if r := ask(t, srv, "tcp", "dev.example.com.", dns.TypeA); len(r.Answer) != 1 {
		t.Errorf("TCP is not limited: %v", r)
	}
}

func TestLimiter(t *testing.T) {
	l := newLimiter()
	now := time.Now()
	a, b := networkOf(netip.MustParseAddr("192.0.2.1")), networkOf(netip.MustParseAddr("2001:db8::1"))
	count := func(network netip.Prefix, n int) (got [3]int) {
		for range n {
			got[l.take(network, now)]++
		}
		return got
	}
	if got := count(a, 2000); got != [3]int{100, 1000, 900} {
		t.Errorf("at once: %v", got)
	}
	if got := count(b, 10); got != [3]int{10, 0, 0} {
		t.Errorf("another network: %v", got)
	}
	now = now.Add(time.Second / 10)
	if got := count(a, 2000); got != [3]int{2, 998, 1000} && got != [3]int{2, 1000, 998} {
		t.Errorf("a moment later: %v", got)
	}
	for addr, want := range map[string]string{"192.0.2.77": "192.0.2.0/24", "::ffff:192.0.2.77": "192.0.2.0/24", "2001:db8:1:2ff::1": "2001:db8:1:200::/56"} {
		if got := networkOf(netip.MustParseAddr(addr)).String(); got != want {
			t.Errorf("%s: %s, want %s", addr, got, want)
		}
	}
}

// What is no question gets no answer, least of all an answer.
func TestNoQuestion(t *testing.T) {
	srv, _ := start(t)
	c, err := net.Dial("udp", srv.Addr())
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close()
	reply := new(dns.Msg).SetQuestion("dev.example.com.", dns.TypeA)
	reply.Response = true
	packed, _ := reply.Pack()
	for name, packet := range map[string][]byte{"many questions": heavy(200), "an answer": packed, "noise": []byte("noise"), "nothing": {}, "a cut question": packed[:20]} {
		_, _ = c.Write(packet)
		_ = c.SetReadDeadline(time.Now().Add(100 * time.Millisecond))
		if n, err := c.Read(make([]byte, 1500)); err == nil {
			t.Errorf("%s: %d bytes", name, n)
		}
	}
	ask(t, srv, "udp", "dev.example.com.", dns.TypeA) // still there
}

// heavy has n questions that all point at one name of 126 labels.
func heavy(n int) []byte {
	b := append(binary.BigEndian.AppendUint16([]byte{1, 2, 0, 0}, uint16(n)), 0, 0, 0, 0, 0, 0)
	b = append(append(b, bytes.Repeat([]byte{1, 'a'}, 126)...), 0, 0, 1, 0, 1)
	for range n - 1 {
		b = append(b, 0xc0, headerSize, 0, 1, 0, 1)
	}
	return b
}

func TestParse(t *testing.T) {
	question := func(change ...func(*dns.Msg)) []byte {
		m := new(dns.Msg).SetQuestion("dev.example.com.", dns.TypeA)
		for _, c := range change {
			c(m)
		}
		b, err := m.Pack()
		if err != nil {
			t.Fatal(err)
		}
		return b
	}
	ns := &dns.NS{Hdr: dns.RR_Header{Name: "dev.example.com.", Rrtype: dns.TypeNS, Class: dns.ClassINET}, Ns: "ns.example.com."}
	edns := func(m *dns.Msg) { m.SetEdns0(1232, true) }
	for name, c := range map[string]struct {
		packet []byte
		want   bool
	}{
		"a question":            {question(), true},
		"with EDNS":             {question(edns), true},
		"another opcode":        {question(func(m *dns.Msg) { m.Opcode = dns.OpcodeNotify }), true},
		"the longest name":      {heavy(1), true},
		"two questions":         {heavy(2), false},
		"none":                  {question(func(m *dns.Msg) { m.Question = nil }), false},
		"with an answer":        {question(func(m *dns.Msg) { m.Answer = []dns.RR{ns} }), false},
		"with an authority":     {question(func(m *dns.Msg) { m.Ns = []dns.RR{ns} }), false},
		"another record":        {question(func(m *dns.Msg) { m.Extra = []dns.RR{ns} }), false},
		"EDNS and another":      {question(edns, func(m *dns.Msg) { m.Extra = append(m.Extra, ns) }), false},
		"EDNS that is cut away": {question(edns)[:33], false},
	} {
		if got := parse(c.packet) != nil; got != c.want {
			t.Errorf("%s: %v", name, got)
		}
	}
}

func FuzzParse(f *testing.F) {
	f.Add(heavy(1))
	f.Add(heavy(3))
	zones := New([]string{"example.com"}, "ns.example.com", nil, 1)
	f.Fuzz(func(_ *testing.T, packet []byte) {
		if r := parse(packet); r != nil {
			m := zones.Answer(r)
			m.Truncate(sizeOver(r))
			_, _ = m.Pack()
		}
	})
}

func BenchmarkParse(b *testing.B) {
	for name, packet := range map[string][]byte{"usual": heavy(1)[:0], "heavy": heavy(160)} {
		if len(packet) == 0 {
			packet, _ = new(dns.Msg).SetQuestion("a.dev.example.com.", dns.TypeA).Pack()
		}
		b.Run(name, func(b *testing.B) {
			for range b.N {
				parse(packet)
			}
		})
	}
}

// A packet that makes the code panic costs its own answer, and nothing else.
func TestPanicEndsOneAnswer(t *testing.T) {
	srv, _ := start(t, func(s *Server) {
		usual := s.answer
		s.answer = func(r *dns.Msg) *dns.Msg {
			if r.Question[0].Name == "bad.example.com." {
				panic("bad")
			}
			return usual(r)
		}
	})
	for _, network := range []string{"udp", "tcp"} {
		bad := new(dns.Msg).SetQuestion("bad.example.com.", dns.TypeA)
		if r, _, err := (&dns.Client{Net: network, Timeout: 200 * time.Millisecond}).Exchange(bad, srv.Addr()); err == nil {
			t.Errorf("%s: %v", network, r)
		}
		ask(t, srv, network, "dev.example.com.", dns.TypeA)
	}
}

func TestReadErrors(t *testing.T) {
	srv, _ := start(t)
	question, _ := new(dns.Msg).SetQuestion("dev.example.com.", dns.TypeA).Pack()
	temporary := errors.New("temporary")
	reads, sent := 0, 0
	err := srv.answerAll(func(buf []byte) (int, *dns.SessionUDP, error) {
		switch reads++; {
		case reads <= 3:
			return 0, nil, temporary
		case reads == 4:
			return copy(buf, question), &dns.SessionUDP{}, nil
		}
		return 0, nil, net.ErrClosed
	}, func([]byte, *dns.SessionUDP) error { sent++; return temporary })
	if !errors.Is(err, net.ErrClosed) || reads != 5 || sent != 1 {
		t.Errorf("%v after %d reads, %d answers", err, reads, sent)
	}
	reads = 0
	err = srv.answerAll(func([]byte) (int, *dns.SessionUDP, error) { reads++; return 0, nil, temporary }, nil)
	if !errors.Is(err, temporary) || reads != maxReadErrors {
		t.Errorf("%v after %d reads", err, reads)
	}
}

func TestFloodStartsNothing(t *testing.T) {
	srv, _ := start(t)
	c, err := net.Dial("udp", srv.Addr())
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close()
	q, _ := new(dns.Msg).SetQuestion("dev.example.com.", dns.TypeA).Pack()
	before, most := runtime.NumGoroutine(), 0
	for range 20000 {
		_, _ = c.Write(q)
		most = max(most, runtime.NumGoroutine())
	}
	if most > before+5 {
		t.Errorf("%d goroutines, %d before", most, before)
	}
}

// One network cannot take all TCP connections, and keeps none for long.
func TestTCPConnections(t *testing.T) {
	refused := 0
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer l.Close()
	limited := &limitedListener{Listener: l, refused: func() { refused++ }, open: map[netip.Prefix]int{}}
	one, two := networkOf(netip.MustParseAddr("192.0.2.1")), networkOf(netip.MustParseAddr("198.51.100.1"))
	for i := range maxTCPPerNetwork + 1 {
		if limited.enter(one) != (i < maxTCPPerNetwork) {
			t.Errorf("connection %d", i)
		}
	}
	if !limited.enter(two) {
		t.Error("another network")
	}
	limited.leave(one)
	if !limited.enter(one) {
		t.Error("one has left")
	}
	for i := range maxTCP {
		limited.enter(networkOf(netip.AddrFrom4([4]byte{10, 0, byte(i), 1})))
	}
	if limited.total != maxTCP || limited.enter(networkOf(netip.MustParseAddr("203.0.113.1"))) {
		t.Errorf("%d in all", limited.total)
	}
}

func TestTCPConnectionEnds(t *testing.T) {
	t.Parallel()
	srv, _ := start(t)
	var held []net.Conn
	for range maxTCPPerNetwork {
		c, err := net.Dial("tcp", srv.Addr())
		if err != nil {
			t.Fatal(err)
		}
		defer c.Close()
		held = append(held, c)
	}
	q := new(dns.Msg).SetQuestion("dev.example.com.", dns.TypeA)
	if r, _, err := (&dns.Client{Net: "tcp"}).Exchange(q, srv.Addr()); err == nil {
		t.Errorf("one too many: %v", r)
	}
	// One question a second keeps it busy, and it ends all the same.
	busy, start, questions := &dns.Conn{Conn: held[0]}, time.Now(), 0
	for ; time.Since(start) < 3*tcpLifetime; questions++ {
		_ = busy.SetDeadline(time.Now().Add(time.Second))
		if busy.WriteMsg(q) != nil {
			break
		}
		if _, err := busy.ReadMsg(); err != nil {
			break
		}
		time.Sleep(time.Second)
	}
	if took := time.Since(start); questions < 2 || took > tcpLifetime+3*time.Second {
		t.Errorf("%d questions in %v", questions, took)
	}
	ask(t, srv, "tcp", "dev.example.com.", dns.TypeA)
}

func TestPortTaken(t *testing.T) {
	taken, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	zones := New([]string{"dev.example.com"}, "ns.gate.example.com", []netip.Addr{netip.MustParseAddr("203.0.113.7")}, 1)
	srv := NewServer(taken.Addr().String(), zones, nil, slog.New(slog.NewTextHandler(io.Discard, nil)))
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan struct{})
	go func() { srv.Run(ctx); close(done) }()
	time.Sleep(100 * time.Millisecond)
	if srv.Err() == nil || srv.Addr() != "" {
		t.Errorf("listens on a taken port: %q", srv.Addr())
	}
	taken.Close()
	listens(t, srv)
	ask(t, srv, "udp", "dev.example.com.", dns.TypeA)
	cancel()
	select {
	case <-done:
	case <-time.After(5 * time.Second):
		t.Error("does not stop")
	}
}
