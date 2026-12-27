package config

import (
	"errors"
	"fmt"
	"net/netip"
	"path/filepath"
	"strings"

	"github.com/telperiontech/telperion/apps/frp-gate/internal/names"
)

// DNS is the authoritative DNS server for zones delegated to frp-gate.
// Without zones it is off.
type DNS struct {
	Zones      []string
	Addr       string       // UDP and TCP
	Nameserver string       // frp-gate's own name in the zones' NS records
	IPs        []netip.Addr // what every name of the zones resolves to: the gateway
}

// Enabled reports whether any zone is configured.
func (d DNS) Enabled() bool { return len(d.Zones) > 0 }

// ACME is where frp-gate gets certificates from, proved through DNS. Without
// a directory it gets none, and Caddy gets one for each name on demand.
type ACME struct {
	Directory string
	Email     string
	CAFile    string // for a CA whose API has a private certificate, such as a test one
	Dir       string // where account, certificates and keys are kept
}

// Enabled reports whether a CA is configured.
func (a ACME) Enabled() bool { return a.Directory != "" }

func loadDNS(env func(k, def string) string) (DNS, error) {
	d := DNS{Addr: env("FRP_GATE_DNS_ADDR", ":7653")}
	var errs []error
	for _, raw := range list(env("FRP_GATE_DNS_ZONES", "")) {
		z, err := names.Domain(raw, false)
		if err != nil {
			errs = append(errs, fmt.Errorf("FRP_GATE_DNS_ZONES: %w", err))
		}
		d.Zones = append(d.Zones, z)
	}
	if !d.Enabled() {
		return DNS{}, nil
	}
	var err error
	if d.Nameserver, err = names.Domain(env("FRP_GATE_DNS_NAMESERVER", ""), false); err != nil {
		errs = append(errs, fmt.Errorf("FRP_GATE_DNS_NAMESERVER must be the name in the zones' NS records, such as ns.gate.example.com: %w", err))
	}
	for _, raw := range list(env("FRP_GATE_DNS_IPS", "")) {
		ip, err := netip.ParseAddr(raw)
		if err != nil {
			errs = append(errs, fmt.Errorf("FRP_GATE_DNS_IPS: %w", err))
		}
		d.IPs = append(d.IPs, ip.Unmap())
	}
	if len(d.IPs) == 0 {
		errs = append(errs, errors.New("FRP_GATE_DNS_IPS is empty: it needs the public addresses of the gateway"))
	}
	return d, errors.Join(errs...)
}

func loadACME(env func(k, def string) string, dns DNS, dbPath string) (ACME, error) {
	a := ACME{
		Directory: env("FRP_GATE_ACME_DIRECTORY", ""),
		Email:     env("FRP_GATE_ACME_EMAIL", ""),
		CAFile:    env("FRP_GATE_ACME_CA_FILE", ""),
		Dir:       env("FRP_GATE_CERT_DIR", ""),
	}
	if a.Dir == "" {
		a.Dir = filepath.Join(filepath.Dir(dbPath), "certificates")
	}
	if a.Enabled() && !dns.Enabled() {
		return a, errors.New("FRP_GATE_ACME_DIRECTORY needs FRP_GATE_DNS_ZONES: certificates are proved through frp-gate's DNS server")
	}
	if a.Enabled() && !strings.HasPrefix(a.Directory, "https://") {
		return a, fmt.Errorf("FRP_GATE_ACME_DIRECTORY must be an https:// URL, got %q", a.Directory)
	}
	return a, nil
}

// list splits a comma-separated value.
func list(s string) []string {
	return strings.FieldsFunc(s, func(r rune) bool { return r == ',' || r == ' ' })
}
