package zonedns

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/netip"
	"time"

	"github.com/miekg/dns"
	"golang.org/x/net/netutil"

	"github.com/telperiontech/telperion/apps/frp-gate/internal/metrics"
	"github.com/telperiontech/telperion/libs/go-kit/ratelimit"
)

const (
	// UDP answers a second for one network, and how many at once. The sender
	// of a UDP question can be forged, so above this the answer is an empty
	// "ask again over TCP": no larger than the question, and a real resolver
	// still gets through.
	ratePerNetwork  = 50
	burstPerNetwork = 200

	maxTCP     = 128 // connections at once
	tcpTimeout = 5 * time.Second
)

// Server serves Zones over UDP and TCP on one address.
type Server struct {
	zones   *Zones
	limiter *ratelimit.Limiter
	metrics *metrics.Metrics
	log     *slog.Logger
	packets net.PacketConn
	conns   net.Listener
}

// Listen binds the address, so that a port that is taken stops the start.
func Listen(addr string, zones *Zones, met *metrics.Metrics, log *slog.Logger) (*Server, error) {
	conns, err := net.Listen("tcp", addr)
	if err != nil {
		return nil, fmt.Errorf("DNS: %w", err)
	}
	// The same port, also where addr leaves it to the system.
	packets, err := net.ListenPacket("udp", conns.Addr().String())
	if err != nil {
		conns.Close()
		return nil, fmt.Errorf("DNS: %w", err)
	}
	return &Server{
		zones: zones, metrics: met, log: log, packets: packets, conns: netutil.LimitListener(conns, maxTCP),
		limiter: &ratelimit.Limiter{Rate: ratePerNetwork, Burst: burstPerNetwork},
	}, nil
}

// Addr is the address it listens on.
func (s *Server) Addr() string { return s.packets.LocalAddr().String() }

// Run serves until ctx ends, or one of the two listeners fails.
func (s *Server) Run(ctx context.Context) error {
	servers := []*dns.Server{
		{PacketConn: s.packets, Handler: dns.HandlerFunc(s.overUDP), UDPSize: maxUDP},
		{Listener: s.conns, Handler: dns.HandlerFunc(s.overTCP), ReadTimeout: tcpTimeout, WriteTimeout: tcpTimeout,
			IdleTimeout: func() time.Duration { return tcpTimeout }, MaxTCPQueries: 100},
	}
	failed := make(chan error, len(servers))
	for _, srv := range servers {
		go func() { failed <- srv.ActivateAndServe() }()
	}
	var err error
	select {
	case <-ctx.Done():
	case err = <-failed:
		err = errors.Join(errors.New("DNS server stopped"), err)
	}
	s.packets.Close()
	s.conns.Close()
	return err
}

func (s *Server) overUDP(w dns.ResponseWriter, r *dns.Msg) {
	m := s.zones.Answer(r)
	if ok, _ := s.limiter.Allow(network(w.RemoteAddr()), 1); !ok {
		m.Answer, m.Ns, m.Truncated = nil, nil, true
	}
	m.Truncate(sizeOver(r))
	s.write(w, m)
}

func (s *Server) overTCP(w dns.ResponseWriter, r *dns.Msg) { s.write(w, s.zones.Answer(r)) }

func (s *Server) write(w dns.ResponseWriter, m *dns.Msg) {
	s.metrics.DNSQuery(dns.RcodeToString[m.Rcode], m.Truncated)
	if err := w.WriteMsg(m); err != nil {
		s.log.Debug("DNS answer not sent", "err", err)
	}
}

// network is what one party can choose addresses from: a /24 or a /56.
func network(addr net.Addr) string {
	ap, err := netip.ParseAddrPort(addr.String())
	if err != nil {
		return ""
	}
	ip := ap.Addr().Unmap()
	bits := 24
	if ip.Is6() {
		bits = 56
	}
	p, _ := ip.WithZone("").Prefix(bits)
	return p.String()
}
