package zonedns

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"runtime/debug"
	"sync/atomic"
	"time"

	"github.com/miekg/dns"

	"github.com/telperiontech/telperion/apps/frp-gate/internal/metrics"
	"github.com/telperiontech/telperion/libs/go-kit/ratelimit"
)

// The pause before the listeners are tried again doubles from the first to
// the last.
const (
	firstPause = time.Second
	lastPause  = time.Minute
)

// Server serves Zones over UDP and TCP on one address.
type Server struct {
	listen  string
	zones   *Zones
	answer  func(*dns.Msg) *dns.Msg // zones.Answer
	limiter *limiter
	// panics is how often one may be logged: whoever found a packet that makes
	// one can send it again.
	panics  ratelimit.Limiter
	metrics *metrics.Metrics
	log     *slog.Logger
	state   atomic.Pointer[state]
}

// state says where the server listens, or why it does not.
type state struct {
	addr string
	err  error
}

// NewServer returns a server for listen; Run makes it listen.
func NewServer(listen string, zones *Zones, met *metrics.Metrics, log *slog.Logger) *Server {
	s := &Server{listen: listen, zones: zones, answer: zones.Answer, limiter: newLimiter(), metrics: met, log: log,
		panics: ratelimit.Limiter{Rate: 1.0 / 60, Burst: 3}}
	s.set(state{err: errors.New("not started")})
	return s
}

func (s *Server) set(st state) {
	s.state.Store(&st)
	s.metrics.DNSListening(st.err == nil)
}

// Addr is the address it listens on; empty while it does not.
func (s *Server) Addr() string { return s.state.Load().addr }

// Err says why the server does not listen; nil when it does.
func (s *Server) Err() error { return s.state.Load().err }

// Run serves until ctx ends. A port that is taken, or a listener that fails,
// is tried again: frp-gate's other work does not need this server.
func (s *Server) Run(ctx context.Context) {
	for pause := firstPause; ; pause = min(2*pause, lastPause) {
		start := time.Now()
		err := s.serve(ctx)
		if ctx.Err() != nil {
			return
		}
		if time.Since(start) > lastPause {
			pause = firstPause
		}
		s.set(state{err: err})
		s.log.Error("DNS server does not listen, names of its zones do not resolve", "addr", s.listen, "next_try_in", pause, "err", err)
		select {
		case <-ctx.Done():
			return
		case <-time.After(pause):
		}
	}
}

// serve listens until ctx ends, or one of the two listeners fails.
func (s *Server) serve(ctx context.Context) error {
	conns, err := net.Listen("tcp", s.listen)
	if err != nil {
		return err
	}
	defer conns.Close()
	// The same port, also where the address leaves it to the system.
	packets, err := net.ListenPacket("udp", conns.Addr().String())
	if err != nil {
		return err
	}
	defer packets.Close()

	failed := make(chan error, 2)
	go func() { failed <- fmt.Errorf("UDP: %w", s.serveUDP(packets.(*net.UDPConn))) }()
	go func() { failed <- fmt.Errorf("TCP: %w", s.serveTCP(conns)) }()
	s.set(state{addr: conns.Addr().String()})
	s.log.Info("DNS server listens", "addr", s.Addr(), "zones", s.zones.names)

	running := 2
	select {
	case <-ctx.Done():
	case err = <-failed:
		running--
	}
	conns.Close()
	packets.Close()
	for range running { // the limiter is for one goroutine
		<-failed
	}
	return err
}

// survive, deferred, ends a panic with the one packet that made it: frp-gate
// also lets in all tunnels.
func (s *Server) survive(after func()) {
	p := recover()
	if p == nil {
		return
	}
	after()
	s.metrics.DNSDropped("panic")
	if ok, _ := s.panics.Allow("", 1); ok {
		s.log.Error("panic while answering a DNS question", "panic", p, "stack", string(debug.Stack()))
	}
}

func (s *Server) count(m *dns.Msg) { s.metrics.DNSQuery(dns.RcodeToString[m.Rcode], m.Truncated) }
