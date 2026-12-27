// Package metrics counts frp-gate's decisions and serves them in the
// Prometheus text format (go-kit promtext), without a client library.
//
// Label values are bounded: op is one of frps' plugin ops, result is
// allow/reject, reason is a fixed code from policy.Decision.Code, and client
// is a client name. DNS response codes come from frp-gate's own answers.
package metrics

import (
	"context"
	"io"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"sync"

	"github.com/telperiontech/telperion/libs/go-kit/promtext"
)

// Metrics holds the counters. A nil *Metrics ignores every call.
type Metrics struct {
	version string

	mu     sync.Mutex
	plugin map[[3]string]uint64 // op, result, reason
	ask    map[[2]string]uint64 // result, reason
	dns    map[[2]string]uint64 // rcode, truncated
	orders map[string]uint64    // result

	dnsDropped   map[string]uint64  // reason
	dnsListening map[string]float64 // "" once there is a DNS server
	orderWeek    map[string]float64 // used, limit
}

// New returns empty counters.
func New(version string) *Metrics {
	return &Metrics{version: version, plugin: map[[3]string]uint64{}, ask: map[[2]string]uint64{},
		dns: map[[2]string]uint64{}, orders: map[string]uint64{},
		dnsDropped: map[string]uint64{}, dnsListening: map[string]float64{}, orderWeek: map[string]float64{}}
}

func result(allow bool) string {
	if allow {
		return "allow"
	}
	return "reject"
}

// knownOps keeps the op label bounded whatever frps sends.
var knownOps = map[string]bool{
	"Login": true, "NewProxy": true, "CloseProxy": true, "Ping": true, "NewWorkConn": true, "NewUserConn": true,
}

// PluginOp counts one frps plugin decision.
func (m *Metrics) PluginOp(op string, allow bool, reason string) {
	if m == nil {
		return
	}
	if !knownOps[op] {
		op = "other"
	}
	m.mu.Lock()
	m.plugin[[3]string{op, result(allow), reason}]++
	m.mu.Unlock()
}

// Ask counts one Caddy TLS ask decision.
func (m *Metrics) Ask(allow bool, reason string) {
	if m == nil {
		return
	}
	m.mu.Lock()
	m.ask[[2]string{result(allow), reason}]++
	m.mu.Unlock()
}

// DNSQuery counts one answer of the DNS server.
func (m *Metrics) DNSQuery(rcode string, truncated bool) {
	if m == nil {
		return
	}
	m.mu.Lock()
	m.dns[[2]string{rcode, strconv.FormatBool(truncated)}]++
	m.mu.Unlock()
}

// DNSDropped counts what the DNS server left without an answer: a question
// far above the rate, a malformed one, a connection too many.
func (m *Metrics) DNSDropped(reason string) {
	if m == nil {
		return
	}
	m.mu.Lock()
	m.dnsDropped[reason]++
	m.mu.Unlock()
}

// DNSListening says whether the DNS server listens.
func (m *Metrics) DNSListening(yes bool) {
	if m == nil {
		return
	}
	m.mu.Lock()
	m.dnsListening[""] = map[bool]float64{true: 1}[yes]
	m.mu.Unlock()
}

// CertificateWeek says how many orders count for the weekly limit.
func (m *Metrics) CertificateWeek(used, limit int) {
	if m == nil {
		return
	}
	m.mu.Lock()
	m.orderWeek["used"], m.orderWeek["limit"] = float64(used), float64(limit)
	m.mu.Unlock()
}

// CertificateOrder counts one finished ACME order.
func (m *Metrics) CertificateOrder(ok bool) {
	if m == nil {
		return
	}
	m.mu.Lock()
	m.orders[map[bool]string{true: "ok", false: "error"}[ok]]++
	m.mu.Unlock()
}

// SessionCounts returns the number of connected sessions per client name,
// with every client present (0 when not connected), so that an alert on
// "home-pi == 0" works.
type SessionCounts func(ctx context.Context) (map[string]int, error)

// Handler serves GET /metrics.
func (m *Metrics) Handler(sessions SessionCounts) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		counts, err := sessions(r.Context())
		if err != nil {
			http.Error(w, "database unavailable", http.StatusServiceUnavailable)
			return
		}
		w.Header().Set("Content-Type", promtext.ContentType)
		m.Write(w, counts)
	})
}

// Write prints all metrics in the Prometheus text format.
func (m *Metrics) Write(w io.Writer, sessions map[string]int) {
	promtext.Header(w, "frp_gate_build_info", "gauge", "frp-gate version.")
	promtext.Sample(w, "frp_gate_build_info", 1, "version", m.version)

	promtext.Header(w, "frp_gate_sessions_connected", "gauge",
		"Connected frpc sessions per client (a heartbeat within FRP_GATE_SESSION_TIMEOUT).")
	for _, c := range sortedKeys(sessions) {
		promtext.Sample(w, "frp_gate_sessions_connected", float64(sessions[c]), "client", c)
	}

	m.mu.Lock()
	defer m.mu.Unlock()
	promtext.Header(w, "frp_gate_plugin_ops_total", "counter", "frps plugin operations by op, result and reason code.")
	pk := make([][3]string, 0, len(m.plugin))
	for k := range m.plugin {
		pk = append(pk, k)
	}
	slices.SortFunc(pk, func(a, b [3]string) int {
		return strings.Compare(strings.Join(a[:], "\x00"), strings.Join(b[:], "\x00"))
	})
	for _, k := range pk {
		promtext.Sample(w, "frp_gate_plugin_ops_total", float64(m.plugin[k]), "op", k[0], "result", k[1], "reason", k[2])
	}

	promtext.Header(w, "frp_gate_tls_ask_total", "counter", "Caddy on-demand TLS asks by result and reason code.")
	for _, k := range sortedPairs(m.ask) {
		promtext.Sample(w, "frp_gate_tls_ask_total", float64(m.ask[k]), "result", k[0], "reason", k[1])
	}

	if len(m.dns) > 0 {
		promtext.Header(w, "frp_gate_dns_answers_total", "counter", "Answers of the DNS server by response code, and whether cut to be asked again over TCP.")
		for _, k := range sortedPairs(m.dns) {
			promtext.Sample(w, "frp_gate_dns_answers_total", float64(m.dns[k]), "rcode", k[0], "truncated", k[1])
		}
	}
	for _, v := range m.dnsListening {
		promtext.Header(w, "frp_gate_dns_listening", "gauge", "Whether the DNS server listens.")
		promtext.Sample(w, "frp_gate_dns_listening", v)
	}
	if len(m.dnsDropped) > 0 {
		promtext.Header(w, "frp_gate_dns_dropped_total", "counter", "Packets and connections the DNS server did not answer, by reason.")
		for _, k := range sortedKeys(m.dnsDropped) {
			promtext.Sample(w, "frp_gate_dns_dropped_total", float64(m.dnsDropped[k]), "reason", k)
		}
	}
	if len(m.orderWeek) > 0 {
		promtext.Header(w, "frp_gate_certificate_orders_week", "gauge", "New certificates of the last seven days, which count for FRP_GATE_ACME_WEEKLY_LIMIT.")
		promtext.Sample(w, "frp_gate_certificate_orders_week", m.orderWeek["used"])
		promtext.Header(w, "frp_gate_certificate_orders_week_limit", "gauge", "FRP_GATE_ACME_WEEKLY_LIMIT.")
		promtext.Sample(w, "frp_gate_certificate_orders_week_limit", m.orderWeek["limit"])
	}
	if len(m.orders) > 0 {
		promtext.Header(w, "frp_gate_certificate_orders_total", "counter", "Finished certificate orders by result.")
		for _, k := range sortedKeys(m.orders) {
			promtext.Sample(w, "frp_gate_certificate_orders_total", float64(m.orders[k]), "result", k)
		}
	}
}

func sortedPairs(m map[[2]string]uint64) [][2]string {
	keys := make([][2]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	slices.SortFunc(keys, func(a, b [2]string) int { return strings.Compare(a[0]+"\x00"+a[1], b[0]+"\x00"+b[1]) })
	return keys
}

func sortedKeys[V any](m map[string]V) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	slices.Sort(keys)
	return keys
}
