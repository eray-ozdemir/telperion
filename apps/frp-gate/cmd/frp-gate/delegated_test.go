package main

import (
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"path/filepath"
	"strings"
	"testing"

	"github.com/telperiontech/telperion/apps/frp-gate/internal/config"
	"github.com/telperiontech/telperion/apps/frp-gate/internal/policy"
	"github.com/telperiontech/telperion/libs/go-kit/health"
)

// What does not work of DNS and certificates is said, and stops nothing.
func TestProblemsAreNoReasonToStop(t *testing.T) {
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	dns := config.DNS{Zones: []string{"dev.example.com"}, Addr: "127.0.0.1:0", Nameserver: "ns.gate.example.com", IPs: []netip.Addr{netip.MustParseAddr("203.0.113.7")}}
	acme := config.ACME{Directory: "https://ca.example.com/directory", Dir: t.TempDir(), CAFile: filepath.Join(t.TempDir(), "missing.pem"), WeeklyLimit: 25, ClientWeeklyLimit: 15}
	for name, c := range map[string]struct {
		cfg  config.Config
		want []string
	}{
		"nothing configured": {config.Config{}, nil},
		"both fail":          {config.Config{DNS: dns, ACME: acme}, []string{"DNS server does not listen", "no certificates by DNS-01"}},
	} {
		pol := &policy.Policy{}
		d := newDelegated(c.cfg, pol, nil, log)
		rec := httptest.NewRecorder()
		d.health(health.Handler(nil)).ServeHTTP(rec, httptest.NewRequest("GET", "/healthz", nil))
		if rec.Code != http.StatusOK || !strings.HasPrefix(rec.Body.String(), "ok\n") {
			t.Errorf("%s: %d %q", name, rec.Code, rec.Body)
		}
		if lines := strings.Count(rec.Body.String(), "\n") - 1; lines != len(c.want) {
			t.Errorf("%s: %d problems", name, lines)
		}
		for _, w := range c.want {
			if !strings.Contains(rec.Body.String(), w) {
				t.Errorf("%s: %q is missing %q", name, rec.Body, w)
			}
		}
		if pol.Certificates != nil {
			t.Errorf("%s: orders without a manager", name)
		}
		rec = httptest.NewRecorder()
		d.certificateHandler().ServeHTTP(rec, httptest.NewRequest("GET", "/tls/certificate?server_name=x.dev.example.com", nil))
		if rec.Code != http.StatusNoContent {
			t.Errorf("%s: certificate %d", name, rec.Code)
		}
	}
}
