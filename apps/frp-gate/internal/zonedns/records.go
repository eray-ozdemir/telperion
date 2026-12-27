// Package zonedns is a small authoritative DNS server for zones that are
// delegated to frp-gate: every name in them is the gateway, and the TXT
// records of ACME's DNS-01 challenge can be added while frp-gate runs.
package zonedns

import (
	"net/netip"
	"slices"
	"strings"
	"sync"

	"github.com/miekg/dns"
)

const (
	addressTTL   = 300
	challengeTTL = 1  // a renewal has other values under the same name
	negativeTTL  = 60 // how long resolvers keep "no such record"
)

// Zones holds the records. Every name in a zone exists, as with a wildcard
// record at its top, so a type a name does not have is an empty answer and
// never NXDOMAIN.
type Zones struct {
	names      []string // fully qualified
	nameserver string
	ips        []netip.Addr
	serial     uint32

	mu  sync.RWMutex
	txt map[string][]string
}

// New returns the records for zones. Names are without the trailing dot.
func New(zones []string, nameserver string, ips []netip.Addr, serial uint32) *Zones {
	z := &Zones{nameserver: dns.Fqdn(nameserver), ips: ips, serial: serial, txt: map[string][]string{}}
	for _, name := range zones {
		z.names = append(z.names, dns.Fqdn(name))
	}
	// The closest zone first, for one inside another.
	slices.SortFunc(z.names, func(a, b string) int { return dns.CountLabel(b) - dns.CountLabel(a) })
	return z
}

// AddTXT adds a value under a name. A name can have several: a certificate
// for D and *.D proves both under _acme-challenge.D.
func (z *Zones) AddTXT(name, value string) {
	z.mu.Lock()
	defer z.mu.Unlock()
	key := key(name)
	z.txt[key] = append(z.txt[key], value)
}

// RemoveTXT takes one value away.
func (z *Zones) RemoveTXT(name, value string) {
	z.mu.Lock()
	defer z.mu.Unlock()
	key := key(name)
	if i := slices.Index(z.txt[key], value); i >= 0 {
		z.txt[key] = slices.Delete(z.txt[key], i, i+1)
	}
	if len(z.txt[key]) == 0 {
		delete(z.txt, key)
	}
}

func key(name string) string { return strings.ToLower(dns.Fqdn(name)) }

// zoneOf returns the zone that name is in, or "".
func (z *Zones) zoneOf(name string) string {
	i := slices.IndexFunc(z.names, func(zone string) bool { return dns.IsSubDomain(zone, name) })
	if i < 0 {
		return ""
	}
	return z.names[i]
}

// records returns the records of one type. owner is the name as it was
// asked, whose upper and lower case a resolver may check in the answer.
func (z *Zones) records(zone, owner string, qtype uint16) []dns.RR {
	name := key(owner)
	header := func(ttl uint32) dns.RR_Header {
		return dns.RR_Header{Name: owner, Rrtype: qtype, Class: dns.ClassINET, Ttl: ttl}
	}
	var out []dns.RR
	switch qtype {
	case dns.TypeA:
		for _, ip := range z.ips {
			if ip.Is4() {
				out = append(out, &dns.A{Hdr: header(addressTTL), A: ip.AsSlice()})
			}
		}
	case dns.TypeAAAA:
		for _, ip := range z.ips {
			if ip.Is6() {
				out = append(out, &dns.AAAA{Hdr: header(addressTTL), AAAA: ip.AsSlice()})
			}
		}
	case dns.TypeTXT:
		z.mu.RLock()
		defer z.mu.RUnlock()
		for _, value := range z.txt[name] {
			out = append(out, &dns.TXT{Hdr: header(challengeTTL), Txt: []string{value}})
		}
	case dns.TypeNS:
		if name == zone {
			out = append(out, &dns.NS{Hdr: header(addressTTL), Ns: z.nameserver})
		}
	case dns.TypeSOA:
		if name == zone {
			out = append(out, z.soa(owner))
		}
	}
	return out
}

func (z *Zones) soa(zone string) *dns.SOA {
	return &dns.SOA{
		Hdr: dns.RR_Header{Name: zone, Rrtype: dns.TypeSOA, Class: dns.ClassINET, Ttl: negativeTTL},
		Ns:  z.nameserver, Mbox: "hostmaster." + zone,
		Serial: z.serial, Refresh: 7200, Retry: 900, Expire: 1209600, Minttl: negativeTTL,
	}
}
