package policy

import (
	"strings"

	"github.com/telperiontech/telperion/apps/frp-gate/internal/names"
	"github.com/telperiontech/telperion/apps/frp-gate/internal/store"
)

// MetaWildcardDomain is the frpc metadatas key with the domain D that this
// frpc has for itself. D and *.D then share one certificate.
const MetaWildcardDomain = "wildcard_domain"

// Certificates gets the certificate of a domain that a tunnel uses.
type Certificates interface {
	Wanted(client, domain string, hosts []string)
}

// wantCertificate asks for the certificate of the domain a client named. The
// domain and everything below it must be granted to the client, and one of
// the hosts its proxies serve must be in it. Without that nothing is refused:
// Caddy gets certificates for the single names on demand, as it does for
// clients that name no domain.
func (p *Policy) wantCertificate(c store.Client, grants []store.Grant, metas map[string]string, hosts []string) {
	raw := metas[MetaWildcardDomain]
	if p.Certificates == nil || raw == "" {
		return
	}
	domain, err := names.Domain(raw, false)
	if err != nil || !hostAllowed(c, grants, domain) || !hostAllowed(c, grants, "*."+domain) {
		p.Log.Debug("wildcard_domain ignored: not granted as a whole", "client", c.Name, "domain", raw)
		return
	}
	var inside []string
	for _, h := range hosts {
		if h == domain || strings.HasSuffix(h, "."+domain) {
			inside = append(inside, h)
		}
	}
	if len(inside) > 0 {
		p.Certificates.Wanted(c.Name, domain, inside)
	}
}
