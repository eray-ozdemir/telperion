package policy

import (
	"slices"
	"testing"

	"github.com/fatedier/frp/pkg/msg"
	plugin "github.com/fatedier/frp/pkg/plugin/server"
)

type wanted struct {
	client string
	domain string
	hosts  []string
}

type recorder struct{ calls []wanted }

func (r *recorder) Wanted(client, domain string, hosts []string) {
	r.calls = append(r.calls, wanted{client, domain, hosts})
}

func TestWildcardDomain(t *testing.T) {
	const pc = "pc.alice.dev.example.com"
	for name, c := range map[string]struct {
		domain string
		hosts  []string
		want   []string // nil: no certificate
	}{
		"its own domain":               {pc, []string{pc, "api." + pc}, []string{pc, "api." + pc}},
		"written another way":          {"PC.alice.dev.example.com.", []string{pc}, []string{pc}},
		"hosts elsewhere do not count": {pc, []string{"mac.alice.dev.example.com", pc}, []string{pc}},
		"no host in it":                {pc, []string{"mac.alice.dev.example.com"}, nil},
		"nothing named":                {"", []string{pc}, nil},
		"another client's":             {"pc.bob.dev.example.com", []string{pc}, nil},
		"more than is granted":         {"alice.dev.example.com", []string{pc}, nil},
		"the whole zone":               {"dev.example.com", []string{pc}, nil},
		"a wildcard":                   {"*." + pc, []string{pc}, nil},
		"no name":                      {"a b", []string{pc}, nil},
	} {
		t.Run(name, func(t *testing.T) {
			f := newFixture(t)
			rec := &recorder{}
			f.p.Certificates = rec
			user := plugin.UserInfo{User: "alice", RunID: "run", Metas: map[string]string{MetaToken: f.tokens["alice"], MetaWildcardDomain: c.domain}}
			in := &plugin.NewProxyContent{User: user, NewProxy: msg.NewProxy{ProxyName: "alice.web", ProxyType: "http", CustomDomains: c.hosts}}
			// A domain that is not granted is no reason to refuse the proxy.
			if d := f.p.NewProxy(f.ctx, f.inst, in); !d.Allow {
				t.Fatal(d.Reason)
			}
			if d := f.p.Ping(f.ctx, f.inst, &plugin.PingContent{User: user}); !d.Allow {
				t.Fatal(d.Reason)
			}
			if c.want == nil {
				if len(rec.calls) != 0 {
					t.Errorf("wanted %v", rec.calls)
				}
				return
			}
			if len(rec.calls) != 2 { // the proxy, and each heartbeat again
				t.Fatalf("wanted %v", rec.calls)
			}
			for _, got := range rec.calls {
				if got.client != "alice" || got.domain != pc || !slices.Equal(got.hosts, c.want) {
					t.Errorf("got %v, want %v", got, c.want)
				}
			}
		})
	}
}

func TestWildcardDomainOfARefusedProxy(t *testing.T) {
	f := newFixture(t)
	rec := &recorder{}
	f.p.Certificates = rec
	user := plugin.UserInfo{User: "alice", RunID: "run", Metas: map[string]string{MetaToken: f.tokens["alice"], MetaWildcardDomain: "pc.alice.dev.example.com"}}
	in := &plugin.NewProxyContent{User: user, NewProxy: msg.NewProxy{ProxyName: "alice.web", ProxyType: "http", CustomDomains: []string{"pc.bob.dev.example.com"}}}
	if d := f.p.NewProxy(f.ctx, f.inst, in); d.Allow || len(rec.calls) != 0 {
		t.Errorf("allow %v, wanted %v", d.Allow, rec.calls)
	}
}
