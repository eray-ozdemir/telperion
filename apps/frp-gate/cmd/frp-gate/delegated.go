package main

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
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
}

func startDelegated(cfg config.Config, pol *policy.Policy, met *metrics.Metrics, log *slog.Logger) (delegated, error) {
	if !cfg.DNS.Enabled() {
		return delegated{}, nil
	}
	zones := zonedns.New(cfg.DNS.Zones, cfg.DNS.Nameserver, cfg.DNS.IPs, uint32(time.Now().Unix()))
	srv, err := zonedns.Listen(cfg.DNS.Addr, zones, met, log)
	if err != nil {
		return delegated{}, err
	}
	d := delegated{dns: srv}
	log.Info("DNS server started", "addr", srv.Addr(), "zones", cfg.DNS.Zones, "nameserver", cfg.DNS.Nameserver, "ips", cfg.DNS.IPs)
	if !cfg.ACME.Enabled() {
		return d, nil
	}

	dir := certs.Dir(cfg.ACME.Dir, cfg.ACME.Directory)
	issuer, err := certs.NewACME(certs.ACMEOptions{
		Directory: cfg.ACME.Directory, Email: cfg.ACME.Email, CAFile: cfg.ACME.CAFile, Version: version, Dir: dir,
	}, zones, log)
	if err != nil {
		return d, fmt.Errorf("FRP_GATE_ACME_CA_FILE: %w", err)
	}
	if d.certs, err = certs.NewManager(cfg.DNS.Zones, dir, issuer, met, log); err != nil {
		return d, fmt.Errorf("FRP_GATE_CERT_DIR: %w", err)
	}
	pol.Certificates = d.certs
	log.Info("certificates by DNS-01", "directory", cfg.ACME.Directory, "dir", dir)
	return d, nil
}

// certificateHandler is there without certificates too, with 204 for every
// name, so that Caddy's config does not depend on this one.
func (d delegated) certificateHandler() http.Handler {
	if d.certs == nil {
		return http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusNoContent) })
	}
	return &certs.Handler{Manager: d.certs}
}

func (d delegated) prune() {
	if d.certs != nil {
		d.certs.Prune()
	}
}

func (d delegated) run(ctx context.Context) error {
	if d.dns == nil {
		<-ctx.Done()
		return nil
	}
	return d.dns.Run(ctx)
}
