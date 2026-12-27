package certs

import (
	"crypto/subtle"
	"log/slog"
	"net/http"
	"sync/atomic"

	"github.com/telperiontech/telperion/apps/frp-gate/internal/names"
	"github.com/telperiontech/telperion/libs/go-kit/ratelimit"
)

// Handler answers Caddy's `get_certificate http`:
// GET /tls/certificate?server_name=<name> → 200 with chain and private key,
// or 204, after which Caddy gets a certificate for the name on demand.
//
// Whoever reaches it gets private keys, so it belongs on the internal
// listener only. With a Key, Caddy's URL needs it too: ?key=<key>. Without
// the right one the answer is 204 and no error, on which Caddy would refuse
// the handshake: names then get certificates on demand.
type Handler struct {
	Manager *Manager
	Key     string // empty: none needed
	Log     *slog.Logger

	wrongKey atomic.Bool // the last request had one
	logged   ratelimit.Limiter
}

// NewHandler returns a Handler; key may be empty.
func NewHandler(m *Manager, key string, log *slog.Logger) *Handler {
	// Anyone who opens a TLS connection makes Caddy ask here.
	return &Handler{Manager: m, Key: key, Log: log, logged: ratelimit.Limiter{Rate: 1.0 / 600, Burst: 1}}
}

// Problem says that Caddy asks with a wrong key; "" if it does not.
func (h *Handler) Problem() string {
	if h.wrongKey.Load() {
		return "certificates are not given to Caddy: ?key= in its URL is missing or wrong"
	}
	return ""
}

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	isWrong := h.Key != "" && subtle.ConstantTimeCompare([]byte(r.URL.Query().Get("key")), []byte(h.Key)) != 1
	h.wrongKey.Store(isWrong)
	if isWrong {
		if ok, _ := h.logged.Allow("", 1); ok {
			h.Log.Warn("certificate not given: ?key= is missing or wrong (logged once in 10 minutes)", "remote", r.RemoteAddr)
		}
		w.WriteHeader(http.StatusNoContent)
		return
	}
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
