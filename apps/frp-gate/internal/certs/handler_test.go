package certs

import (
	"context"
	"io"
	"log/slog"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/telperiontech/telperion/libs/go-kit/httpserver"
)

func get(h *Handler, query string) *httptest.ResponseRecorder {
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest("GET", "/tls/certificate?"+query, nil))
	return rec
}

func TestHandler(t *testing.T) {
	f := newFixture(t)
	f.want(pc)
	h := &Handler{Manager: f.m}
	for name, want := range map[string]int{"api." + pc: 200, "API." + pc: 200, "example.org": 204, "": 204, "../account": 204} {
		rec := get(h, "server_name="+name)
		if rec.Code != want {
			t.Errorf("%q: %d", name, rec.Code)
		}
		if _, err := Parse(rec.Body.Bytes()); (err == nil) != (want == 200) {
			t.Errorf("%q: body: %v", name, err)
		}
	}
}

func TestHandlerWithKey(t *testing.T) {
	f := newFixture(t)
	f.want(pc)
	var log strings.Builder
	h := NewHandler(f.m, "the-key", slog.New(slog.NewTextHandler(&log, nil)))
	for query, want := range map[string]int{"key=the-key&": 200, "key=another&": 204, "key=&": 204, "": 204} {
		if rec := get(h, query+"server_name="+pc); rec.Code != want || (rec.Body.Len() > 0) != (want == 200) {
			t.Errorf("%q: %d", query, rec.Code)
		}
	}
	for range 100 {
		get(h, "server_name="+pc)
	}
	if n := strings.Count(log.String(), "\n"); n != 1 || h.Problem() == "" {
		t.Errorf("%d lines in the log, problem %q", n, h.Problem())
	}
	get(h, "key=the-key&server_name="+pc)
	if h.Problem() != "" {
		t.Errorf("the key is right now: %q", h.Problem())
	}
	if strings.Contains(log.String(), "the-key") || strings.Contains(log.String(), "another") {
		t.Errorf("a key in the log: %s", &log)
	}
}

// With the server's own timeouts: an order that takes too long must end in
// 204. On a closed connection Caddy refuses the handshake.
func TestHandlerAnswersInTime(t *testing.T) {
	t.Parallel()
	f := newFixture(t)
	f.ca.hold = make(chan struct{})
	defer f.idle()
	defer close(f.ca.hold)
	f.m.maxWait = maxWait
	f.m.Wanted("alice", pc, []string{pc})
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	srv := httpserver.New("", &Handler{Manager: f.m})
	go func() { _ = srv.Serve(l) }()
	defer func() { _ = srv.Shutdown(context.Background()) }()
	if maxWait > srv.WriteTimeout-5*time.Second {
		t.Errorf("waits %v, the server closes after %v", maxWait, srv.WriteTimeout)
	}
	start := time.Now()
	resp, err := http.Get("http://" + l.Addr().String() + "/tls/certificate?server_name=" + pc)
	if err != nil {
		t.Fatalf("after %v: %v", time.Since(start), err)
	}
	defer resp.Body.Close()
	if body, _ := io.ReadAll(resp.Body); resp.StatusCode != http.StatusNoContent || len(body) != 0 {
		t.Errorf("after %v: %d", time.Since(start), resp.StatusCode)
	}
}
