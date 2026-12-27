package certs

import (
	"net/http"

	"github.com/telperiontech/telperion/apps/frp-gate/internal/names"
)

// Handler answers Caddy's `get_certificate http`:
// GET /tls/certificate?server_name=<name> → 200 with chain and private key,
// or 204, after which Caddy gets a certificate for the name on demand.
//
// Whoever reaches it gets private keys, so it belongs on the internal
// listener only.
type Handler struct{ Manager *Manager }

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	host, err := names.Domain(r.URL.Query().Get("server_name"), false)
	if err != nil {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	cert := h.Manager.Find(r.Context(), host)
	if cert == nil {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	w.Header().Set("Content-Type", "application/x-pem-file")
	w.Header().Set("Cache-Control", "no-store")
	_, _ = w.Write(cert.PEM)
}
