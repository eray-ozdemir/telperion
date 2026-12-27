// Package certs gets one certificate for everything a client serves under a
// domain of its own, D: for D and *.D. It is proved by DNS-01 through
// frp-gate's DNS server, ordered when a tunnel starts to use the domain, and
// handed to Caddy during the handshake.
package certs

import (
	"crypto/tls"
	"crypto/x509"
	"fmt"
	"slices"
	"strings"
	"time"
)

// maxNames is how many names one certificate may have. Let's Encrypt allows
// 100.
const maxNames = 50

// Certificate is a chain with its key, as a PEM text in the form Caddy takes.
type Certificate struct {
	PEM  []byte
	Leaf *x509.Certificate
}

// Parse reads a chain and its key and checks that they belong together.
func Parse(pem []byte) (*Certificate, error) {
	pair, err := tls.X509KeyPair(pem, pem)
	if err != nil {
		return nil, err
	}
	if pair.Leaf == nil {
		return nil, fmt.Errorf("certificate without a leaf")
	}
	return &Certificate{PEM: pem, Leaf: pair.Leaf}, nil
}

func (c *Certificate) validAt(now time.Time) bool {
	return c != nil && now.After(c.Leaf.NotBefore) && now.Before(c.Leaf.NotAfter)
}

// names returns what the certificate is for; none for no certificate.
func (c *Certificate) names() []string {
	if c == nil {
		return nil
	}
	return c.Leaf.DNSNames
}

// namesFor returns the names a certificate of domain needs, to serve these
// hosts of it: "*" stands for one label only in a certificate, so what lies
// deeper needs a wildcard of its own parent. Hosts of other domains are left
// out.
func namesFor(domain string, hosts []string) []string {
	out := []string{domain, "*." + domain}
	for _, h := range hosts {
		if h == domain || !strings.HasSuffix(h, "."+domain) {
			continue
		}
		_, parent, _ := strings.Cut(h, ".")
		if name := "*." + parent; !slices.Contains(out, name) {
			out = append(out, name)
		}
	}
	return out
}

// merged returns the first names and, while there is room, the others. What
// a certificate has comes first when it gets more names: two tunnels with one
// domain would otherwise replace each other's forever. A name that finds no
// room is served by Caddy's certificate on demand.
func merged(first, others []string) []string {
	out := slices.Clone(first)
	for _, name := range others {
		if !slices.Contains(out, name) {
			out = append(out, name)
		}
	}
	return out[:min(len(out), maxNames)]
}

// sameNames compares two lists without their order.
func sameNames(a, b []string) bool {
	return slices.Equal(slices.Sorted(slices.Values(a)), slices.Sorted(slices.Values(b)))
}

// serves reports whether a certificate with these names is for host.
func serves(names []string, host string) bool {
	_, parent, _ := strings.Cut(host, ".")
	return slices.Contains(names, host) || slices.Contains(names, "*."+parent)
}
