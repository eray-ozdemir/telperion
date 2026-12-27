package main

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"slices"
	"time"

	"github.com/telperiontech/telperion/apps/frp-gate/internal/certs"
	"github.com/telperiontech/telperion/apps/frp-gate/internal/config"
	"github.com/telperiontech/telperion/apps/frp-gate/internal/metrics"
	"github.com/telperiontech/telperion/apps/frp-gate/internal/policy"
	"github.com/telperiontech/telperion/apps/frp-gate/internal/zonedns"
)

// delegated is what frp-gate does for zones that are delegated to it: their
// DNS, and certificates proved through it. Without configuration it does
// nothing.
type delegated struct {
	dns   *zonedns.Server
	certs *certs.Manager
	// endpoint gives Caddy the certificates; nil without them.
	endpoint *certs.Handler
	// certsErr is why there are no certificates though they are configured.
	certsErr error
}

// newDelegated never fails: frps' logins and Caddy's ask go on without DNS
// and without these certificates. problems says what is wrong.
func newDelegated(cfg config.Config, pol *policy.Policy, met *metrics.Metrics, log *slog.Logger) delegated {
	if !cfg.DNS.Enabled() {
		return delegated{}
	}
	zones := zonedns.New(cfg.DNS.Zones, cfg.DNS.Nameserver, cfg.DNS.IPs, uint32(time.Now().Unix()))
	d := delegated{dns: zonedns.NewServer(cfg.DNS.Addr, zones, met, log)}
	if !cfg.ACME.Enabled() {
		return d
	}
	if d.certs, d.certsErr = newCertificates(cfg, zones, d.dns.Err, met, log); d.certsErr != nil {
		log.Error("no certificates by DNS-01, Caddy gets them on demand", "err", d.certsErr)
		return d
	}
	pol.Certificates = d.certs
	d.endpoint = certs.NewHandler(d.certs, cfg.ACME.Key, log)
	return d
}

func newCertificates(cfg config.Config, zones *zonedns.Zones, dnsErr func() error, met *metrics.Metrics, log *slog.Logger) (*certs.Manager, error) {
	dir := certs.Dir(cfg.ACME.Dir, cfg.ACME.Directory)
	issuer, err := certs.NewACME(certs.ACMEOptions{
		Directory: cfg.ACME.Directory, Email: cfg.ACME.Email, CAFile: cfg.ACME.CAFile, Version: version, Dir: dir,
	}, zones, log)
	if err != nil {
		return nil, fmt.Errorf("FRP_GATE_ACME_CA_FILE: %w", err)
	}
	limits := certs.Limits{Weekly: cfg.ACME.WeeklyLimit, ClientWeekly: cfg.ACME.ClientWeeklyLimit}
	m, err := certs.NewManager(certs.Options{Zones: cfg.DNS.Zones, Dir: dir, Issuer: issuer, Limits: limits, DNS: dnsErr, Metrics: met, Log: log})
	if err != nil {
		return nil, fmt.Errorf("FRP_GATE_CERT_DIR: %w", err)
	}
	log.Info("certificates by DNS-01", "directory", cfg.ACME.Directory, "dir", dir)
	return m, nil
}

// health adds problems to the text of /healthz. The status stays: a restart
// of the container would not help, and would end what still works.
func (d delegated) health(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		next.ServeHTTP(w, r)
		for _, p := range d.problems() {
			fmt.Fprintln(w, p)
		}
	})
}

func (d delegated) problems() []string {
	var out []string
	if d.dns != nil && d.dns.Err() != nil {
		out = append(out, "DNS server does not listen: "+d.dns.Err().Error())
	}
	if d.certsErr != nil {
		out = append(out, "no certificates by DNS-01: "+d.certsErr.Error())
	}
	if d.endpoint != nil {
		out = append(out, d.certs.Problem(), d.endpoint.Problem())
	}
	return slices.DeleteFunc(out, func(p string) bool { return p == "" })
}

// certificateHandler is there without certificates too, with 204 for every
// name, so that Caddy's config does not depend on this one.
func (d delegated) certificateHandler() http.Handler {
	if d.endpoint == nil {
		return http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusNoContent) })
	}
	return d.endpoint
}

func (d delegated) prune() {
	if d.certs != nil {
		d.certs.Prune()
	}
}

func (d delegated) run(ctx context.Context) {
	if d.dns != nil {
		d.dns.Run(ctx)
	}
}
