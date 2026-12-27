package zonedns

import (
	"slices"

	"github.com/miekg/dns"
)

// maxUDP is the answer size over UDP that is not fragmented on usual paths
// (DNS flag day 2020).
const maxUDP = 1232

// refusedTypes are never answered: zone transfers, and "everything", which
// serves mostly to make a small question into a large answer (RFC 8482).
var refusedTypes = []uint16{dns.TypeAXFR, dns.TypeIXFR, dns.TypeANY}

// Answer answers one question from the zones and nothing else: a name
// outside them is refused, as this is no resolver.
func (z *Zones) Answer(r *dns.Msg) *dns.Msg {
	m := new(dns.Msg)
	m.SetReply(r)
	m.RecursionAvailable = false
	m.Compress = true
	if opt := r.IsEdns0(); opt != nil {
		m.SetEdns0(maxUDP, false)
		if opt.Version() != 0 {
			return withRcode(m, dns.RcodeBadVers)
		}
	}
	if r.Opcode != dns.OpcodeQuery {
		return withRcode(m, dns.RcodeNotImplemented)
	}
	if len(r.Question) != 1 {
		return withRcode(m, dns.RcodeFormatError)
	}
	q := r.Question[0]
	zone := z.zoneOf(q.Name)
	if zone == "" || q.Qclass != dns.ClassINET || slices.Contains(refusedTypes, q.Qtype) {
		return withRcode(m, dns.RcodeRefused)
	}
	m.Authoritative = true
	m.Answer = z.records(zone, q.Name, q.Qtype)
	if len(m.Answer) == 0 {
		m.Ns = []dns.RR{z.soa(zone)}
	}
	return m
}

func withRcode(m *dns.Msg, rcode int) *dns.Msg {
	m.Rcode = rcode
	return m
}

// sizeOver returns how large an answer the asker takes over UDP.
func sizeOver(r *dns.Msg) int {
	opt := r.IsEdns0()
	if opt == nil {
		return dns.MinMsgSize
	}
	return min(max(int(opt.UDPSize()), dns.MinMsgSize), maxUDP)
}
