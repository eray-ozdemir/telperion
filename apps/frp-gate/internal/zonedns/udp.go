package zonedns

import (
	"errors"
	"net"
	"time"

	"github.com/miekg/dns"
	"golang.org/x/net/ipv4"
	"golang.org/x/net/ipv6"
)

const (
	// At most this many UDP packets are read in each tick, 20000 a second.
	// What comes faster is dropped by the kernel, which costs next to nothing,
	// and leaves the processor to frps and Caddy.
	tick           = 10 * time.Millisecond
	packetsPerTick = 200

	// maxQuestion is more than the longest name and the EDNS options of real
	// resolvers need. What is longer is cut, and then no question.
	maxQuestion = 512

	// maxReadErrors in a row, one a tick, mean that the socket is broken.
	maxReadErrors = 100
)

// read is dns.ReadFromSessionUDP on a connection.
type read func(buf []byte) (int, *dns.SessionUDP, error)

// serveUDP reads, answers and forgets one packet after the other. Answers
// come from memory, so one goroutine is enough, and a flood has nothing to
// pile up in: miekg/dns starts a goroutine for each packet instead.
func (s *Server) serveUDP(conn *net.UDPConn) error {
	if err := wantDestination(conn); err != nil {
		return err
	}
	from := func(buf []byte) (int, *dns.SessionUDP, error) { return dns.ReadFromSessionUDP(conn, buf) }
	return s.answerAll(from, func(reply []byte, to *dns.SessionUDP) error {
		_, err := dns.WriteToSessionUDP(conn, reply, to)
		return err
	})
}

// answerAll goes on until the connection is closed or reading keeps failing.
func (s *Server) answerAll(from read, send func([]byte, *dns.SessionUDP) error) error {
	buf := make([]byte, maxQuestion)
	failures := 0
	for start, n := time.Now(), 0; ; n++ {
		if n == packetsPerTick {
			time.Sleep(tick - time.Since(start))
			start, n = time.Now(), 0
		}
		size, sender, err := from(buf)
		if err != nil {
			if failures++; errors.Is(err, net.ErrClosed) || failures == maxReadErrors {
				return err
			}
			s.log.Debug("DNS packet not read", "err", err)
			time.Sleep(tick)
			continue
		}
		failures = 0
		if reply := s.replyUDP(buf[:size], sender.RemoteAddr()); reply != nil {
			if err := send(reply, sender); err != nil {
				s.log.Debug("DNS answer not sent", "err", err)
			}
		}
	}
}

// replyUDP returns the packet to send back, or nil.
func (s *Server) replyUDP(packet []byte, from net.Addr) (reply []byte) {
	defer s.survive(func() { reply = nil })
	v := s.limiter.take(networkOf(addrOf(from)), time.Now())
	if v == drop {
		s.metrics.DNSDropped("rate")
		return nil
	}
	r := parse(packet)
	if r == nil {
		s.metrics.DNSDropped("malformed")
		return nil
	}
	m := s.answer(r)
	if v == askOverTCP {
		m.Answer, m.Ns, m.Truncated = nil, nil, true
	}
	m.Truncate(sizeOver(r))
	s.count(m)
	reply, err := m.Pack()
	if err != nil {
		s.log.Debug("DNS answer not packed", "err", err)
		return nil
	}
	return reply
}

// wantDestination makes the system say which address a packet came to, so
// that the answer comes from the same one on a host that has several.
func wantDestination(conn *net.UDPConn) error {
	err6 := ipv6.NewPacketConn(conn).SetControlMessage(ipv6.FlagDst|ipv6.FlagInterface, true)
	err4 := ipv4.NewPacketConn(conn).SetControlMessage(ipv4.FlagDst|ipv4.FlagInterface, true)
	if err6 != nil && err4 != nil {
		return err4
	}
	return nil
}
