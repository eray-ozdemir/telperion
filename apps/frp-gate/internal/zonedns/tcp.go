package zonedns

import (
	"errors"
	"net"
	"net/netip"
	"sync"
	"time"

	"github.com/miekg/dns"
)

const (
	maxTCP           = 128 // connections at once
	maxTCPPerNetwork = 8
	tcpQuestions     = 16              // on one connection
	tcpIdle          = 2 * time.Second // for a question, and between two
	tcpLifetime      = 5 * time.Second // of a connection, whatever it does
)

func (s *Server) serveTCP(l net.Listener) error {
	srv := &dns.Server{
		Listener:    &limitedListener{Listener: l, refused: func() { s.metrics.DNSDropped("connections") }, open: map[netip.Prefix]int{}},
		Handler:     dns.HandlerFunc(s.overTCP),
		ReadTimeout: tcpIdle, WriteTimeout: tcpIdle, IdleTimeout: func() time.Duration { return tcpIdle },
		MaxTCPQueries:  tcpQuestions,
		DecorateReader: func(r dns.Reader) dns.Reader { return questionReader{r, s} },
	}
	return srv.ActivateAndServe()
}

// questionReader ends a connection on which something else than a question
// comes, before miekg/dns unpacks it in a goroutine without a recover.
type questionReader struct {
	dns.Reader
	server *Server
}

func (q questionReader) ReadTCP(conn net.Conn, timeout time.Duration) ([]byte, error) {
	packet, err := q.Reader.ReadTCP(conn, timeout)
	if err == nil && !q.server.isQuestion(packet) {
		q.server.metrics.DNSDropped("malformed")
		return nil, errors.New("no DNS question")
	}
	return packet, err
}

func (s *Server) isQuestion(packet []byte) (is bool) {
	defer s.survive(func() { is = false })
	return parse(packet) != nil
}

func (s *Server) overTCP(w dns.ResponseWriter, r *dns.Msg) {
	defer s.survive(func() { w.Close() })
	m := s.answer(r)
	s.count(m)
	if err := w.WriteMsg(m); err != nil {
		s.log.Debug("DNS answer not sent", "err", err)
	}
}

// limitedListener closes at once what is above the limits, for one network
// and in all: waiting connections would keep out everybody else.
type limitedListener struct {
	net.Listener
	refused func()

	mu    sync.Mutex
	open  map[netip.Prefix]int
	total int
}

func (l *limitedListener) Accept() (net.Conn, error) {
	for {
		c, err := l.Listener.Accept()
		if err != nil {
			return nil, err
		}
		network := networkOf(addrOf(c.RemoteAddr()))
		if l.enter(network) {
			return &shortConn{Conn: c, end: time.Now().Add(tcpLifetime), leave: sync.OnceFunc(func() { l.leave(network) })}, nil
		}
		l.refused()
		c.Close()
	}
}

func (l *limitedListener) enter(network netip.Prefix) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.total >= maxTCP || l.open[network] >= maxTCPPerNetwork {
		return false
	}
	l.total++
	l.open[network]++
	return true
}

func (l *limitedListener) leave(network netip.Prefix) {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.total--
	if l.open[network]--; l.open[network] == 0 {
		delete(l.open, network)
	}
}

// shortConn cuts every deadline to the end of its life.
type shortConn struct {
	net.Conn
	end   time.Time
	leave func()
}

func (c *shortConn) cut(t time.Time) time.Time {
	if t.IsZero() || t.After(c.end) {
		return c.end
	}
	return t
}

func (c *shortConn) SetDeadline(t time.Time) error      { return c.Conn.SetDeadline(c.cut(t)) }
func (c *shortConn) SetReadDeadline(t time.Time) error  { return c.Conn.SetReadDeadline(c.cut(t)) }
func (c *shortConn) SetWriteDeadline(t time.Time) error { return c.Conn.SetWriteDeadline(c.cut(t)) }

func (c *shortConn) Close() error {
	c.leave()
	return c.Conn.Close()
}

func addrOf(a net.Addr) netip.Addr {
	switch a := a.(type) {
	case *net.UDPAddr:
		return a.AddrPort().Addr()
	case *net.TCPAddr:
		return a.AddrPort().Addr()
	}
	return netip.Addr{}
}
