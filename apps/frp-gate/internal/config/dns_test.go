package config

import (
	"path/filepath"
	"strings"
	"testing"
)

func TestDNSAndACME(t *testing.T) {
	base := map[string]string{"FRP_GATE_ADMIN_PASSWORD": "long-enough-password"}
	on := map[string]string{"FRP_GATE_DNS_ZONES": "dev.example.com, DEV.example.net.", "FRP_GATE_DNS_NAMESERVER": "ns.gate.example.com", "FRP_GATE_DNS_IPS": "203.0.113.7,2001:db8::7"}
	const ca = "https://ca.example.com/directory"
	load := func(maps ...map[string]string) (Config, error) {
		env := map[string]string{}
		for _, m := range append([]map[string]string{base}, maps...) {
			for k, v := range m {
				env[k] = v
			}
		}
		return Load(func(k string) string { return env[k] })
	}

	c, err := load()
	if err != nil || c.DNS.Enabled() || c.ACME.Enabled() {
		t.Errorf("off by default: %+v %+v %v", c.DNS, c.ACME, err)
	}
	c, err = load(on)
	if err != nil || strings.Join(c.DNS.Zones, " ") != "dev.example.com dev.example.net" || len(c.DNS.IPs) != 2 || c.DNS.Addr != ":7653" || c.ACME.Enabled() {
		t.Errorf("DNS alone: %+v %+v %v", c.DNS, c.ACME, err)
	}
	c, err = load(on, map[string]string{"FRP_GATE_ACME_DIRECTORY": ca, "FRP_GATE_DB": "/data/x.db"})
	if err != nil || !c.ACME.Enabled() || filepath.ToSlash(c.ACME.Dir) != "/data/certificates" {
		t.Errorf("with certificates: %+v %v", c.ACME, err)
	}
	if c.ACME.WeeklyLimit != 25 || c.ACME.ClientWeeklyLimit != 15 || c.ACME.Key != "" {
		t.Errorf("defaults: %d %d %q", c.ACME.WeeklyLimit, c.ACME.ClientWeeklyLimit, c.ACME.Key)
	}

	for name, m := range map[string]map[string]string{
		"FRP_GATE_DNS_NAMESERVER":           {"FRP_GATE_DNS_NAMESERVER": ""},
		"FRP_GATE_DNS_IPS is":               {"FRP_GATE_DNS_IPS": ""},
		"FRP_GATE_DNS_IPS: ":                {"FRP_GATE_DNS_IPS": "gateway"},
		"FRP_GATE_DNS_ZONES: ":              {"FRP_GATE_DNS_ZONES": "*.example.com"},
		"FRP_GATE_ACME_WEEKLY_LIMIT":        {"FRP_GATE_ACME_WEEKLY_LIMIT": "0"},
		"FRP_GATE_ACME_CLIENT_WEEKLY_LIMIT": {"FRP_GATE_ACME_CLIENT_WEEKLY_LIMIT": "many"},
		"FRP_GATE_CERTIFICATE_KEY":          {"FRP_GATE_CERTIFICATE_KEY": "short"},
		"must be an https":                  {"FRP_GATE_ACME_DIRECTORY": "http://ca.example.com"},
	} {
		if _, err := load(on, m); err == nil || !strings.Contains(err.Error(), name) {
			t.Errorf("%s: %v", name, err)
		}
	}
	if _, err := load(map[string]string{"FRP_GATE_ACME_DIRECTORY": ca}); err == nil || !strings.Contains(err.Error(), "needs FRP_GATE_DNS_ZONES") {
		t.Errorf("certificates without DNS: %v", err)
	}
}
