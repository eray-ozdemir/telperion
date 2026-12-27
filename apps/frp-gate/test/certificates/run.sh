#!/usr/bin/env bash
# frp-gate certificate test: a zone delegated to frp-gate by an NS record, one
# certificate for D and *.D by DNS-01 when a tunnel starts, handed to Caddy;
# and Caddy's own certificate on demand wherever frp-gate has none.
#
#   FRP_VERSION=0.65.0 CADDY_VERSION=2.11.9 ./run.sh   (default: 0.72.0, 2.10.2)
#   VERBOSE=true ./run.sh                              (print container logs at the end)
set -euo pipefail
cd "$(dirname "$0")"

secret() { od -An -N32 -tx1 /dev/urandom | tr -d ' \n'; }
export FRP_GATE_ADMIN_PASSWORD="certificate-test-password"
FRP_GATE_INSTANCE_KEY=$(secret); ALICE_TOKEN=$(secret); BOB_TOKEN=$(secret); DAVE_TOKEN=$(secret); FRP_GATE_CERTIFICATE_KEY=$(secret)
export FRP_GATE_INSTANCE_KEY ALICE_TOKEN BOB_TOKEN DAVE_TOKEN FRP_GATE_CERTIFICATE_KEY
FAILED=0
PC=pc.alice.dev.test.example

info() { echo -e "\033[0;34mℹ️  $*\033[0m"; }
pass() { echo -e "\033[0;32m✅ $*\033[0m"; }
fail() { echo -e "\033[0;31m❌ $*\033[0m"; FAILED=1; }
compose() { docker compose "$@"; }
cleanup() {
    local code=$?
    if [ "$code" -ne 0 ] || [ "$FAILED" -ne 0 ] || [ "${VERBOSE:-false}" = "true" ]; then
        compose logs --no-color 2>&1 | grep -v 'op=Ping' | tail -n 250 || true
    fi
    compose down -v --remove-orphans -t 1 >/dev/null 2>&1 || true
    [ "$FAILED" -eq 0 ] && [ "$code" -eq 0 ] || exit 1
}
trap cleanup EXIT

in_browser() { compose exec -T browser "$@"; }
# request HOST: the status of an https request and how long it took.
request() { in_browser curl -sk -o /dev/null -w '%{http_code} %{time_total}s' --max-time 60 "https://$1/" || true; }
status() { request "$1" | cut -d' ' -f1; }
# certificate HOST: its names and serial number, on one line.
certificate() {
    in_browser sh -c "openssl s_client -connect $1:443 -servername $1 </dev/null 2>/dev/null | openssl x509 -noout -ext subjectAltName -serial 2>/dev/null" |
        grep -E 'DNS:|serial' | tr -d ' ' | paste -sd' ' || true
}
metric() { in_browser curl -s http://frp-gate:7600/metrics | sed -n "s/^$1 //p"; }
ordered() { metric 'frp_gate_certificate_orders_total{result="ok"}'; }
expect() { # expect DESCRIPTION GOT WANT
    if [ "$2" = "$3" ]; then pass "$1 ($2)"; else fail "$1: got '$2', want '$3'"; fi
}
matches() { # matches DESCRIPTION GOT PATTERN
    if grep -qE "$3" <<<"$2"; then pass "$1 ($2)"; else fail "$1: got '$2', want /$3/"; fi
}
wait_for() { # wait_for SECONDS DESCRIPTION COMMAND...
    local timeout=$1 what=$2; shift 2
    for _ in $(seq "$timeout"); do if "$@" >/dev/null 2>&1; then return 0; fi; sleep 1; done
    fail "timed out after ${timeout}s waiting for: $what"
}
healthy() { in_browser curl -fsS http://frp-gate:7600/healthz; }
logged() { grep -q "$2" <<<"$(compose logs "$1" 2>&1)"; }

echo "🚀 frp-gate certificate test (frp v${FRP_VERSION:-0.72.0}, Caddy ${CADDY_VERSION:-2.10.2})"
info "Building images..."
compose build --quiet >/dev/null 2>&1 || compose build
compose up -d --quiet-pull parent resolver pebble frp-gate caddy frps backend browser >/dev/null 2>&1
wait_for 30 "frp-gate health" healthy

echo ""
echo "🧪 DNS, through the resolver and the parent zone's NS record"
dig() { in_browser dig +short "$@"; }
expect "a name of the zone is the gateway" "$(dig A api.$PC)" 10.213.78.12
expect "over TCP too" "$(dig +tcp A other.dev.test.example)" 10.213.78.12
expect "the zone's NS" "$(dig NS dev.test.example)" ns.gate.test.example.
expect "no answer for other domains" "$(in_browser dig @10.213.78.10 www.test.example | sed -n 's/.*status: \([A-Z]*\).*/\1/p')" REFUSED

echo ""
echo "🧪 One certificate for a tunnel's domain"
matches "before a tunnel uses it there is none" "$(status "$PC")" '^000$'
compose up -d frpc-alice >/dev/null 2>&1
wait_for 30 "alice's proxies" logged frpc-alice 'start proxy success'
matches "the first request waits for the certificate" "$(request "api.$PC")" '^200 '
matches "the next one does not" "$(request "$PC")" '^200 0\.'
matches "nor one two labels below" "$(request "calendar.shop.$PC")" '^200 0\.'
FIRST=$(certificate "$PC")
expect "it is for D, *.D and the deeper name" "$(cut -d' ' -f1 <<<"$FIRST" | tr ',' '\n' | sort | paste -sd' ')" "DNS:*.$PC DNS:*.shop.$PC DNS:$PC"
expect "api has the same one" "$(certificate "api.$PC")" "$FIRST"
expect "the deeper name too" "$(certificate "calendar.shop.$PC")" "$FIRST"
expect "that was one order" "$(ordered)" 1
expect "and counts for the week" "$(metric frp_gate_certificate_orders_week)" 1
expect "without the key there is no certificate" "$(in_browser curl -s -o /dev/null -w '%{http_code}' "http://frp-gate:7600/tls/certificate?server_name=$PC")" 204
wait_for 15 "the CA's renewal time" logged frp-gate 'got renewal info' && pass "frp-gate asked the CA when to renew (ARI)"

echo ""
echo "🧪 It outlives restarts"
compose stop -t 2 frpc-alice >/dev/null 2>&1
compose restart -t 2 frp-gate >/dev/null 2>&1
wait_for 30 "frp-gate health" healthy
expect "without a tunnel, after a restart of frp-gate" "$(certificate "api.$PC")" "$FIRST"
compose start frpc-alice >/dev/null 2>&1
wait_for 60 "alice's name again" bash -c "docker compose exec -T browser curl -sk --max-time 5 https://$PC/ | grep -q Hostname"
expect "with the tunnel again: the same" "$(certificate "$PC")" "$FIRST"
expect "and no new order" "$(ordered)" ""
expect "the old one still counts" "$(metric frp_gate_certificate_orders_week)" 1

echo ""
echo "🧪 Without a certificate here, Caddy gets one on demand"
compose up -d frpc-bob frpc-dave >/dev/null 2>&1
wait_for 30 "bob's proxy" logged frpc-bob 'start proxy success'
wait_for 30 "dave's proxy" logged frpc-dave 'start proxy success'
matches "bob, who named alice's domain" "$(request api.pc.bob.dev.test.example)" '^200 '
matches "  has one for his own name" "$(certificate api.pc.bob.dev.test.example)" '^DNS:api\.pc\.bob\.dev\.test\.example serial'
matches "dave, in a zone that is not delegated" "$(request api.pc.dave.old.test.example)" '^200 '
matches "  has one for the name" "$(certificate api.pc.dave.old.test.example)" '^DNS:api\.pc\.dave\.old\.test\.example serial'
matches "a name that nobody uses gets none" "$(status nobody.pc.bob.dev.test.example)" '^000$'
expect "alice's is untouched" "$(certificate "$PC")" "$FIRST"

echo ""
echo "🧪 Keys stay inside"
SECRETS=$(compose logs frp-gate 2>&1 | grep -c 'PRIVATE KEY' || true)
expect "no key in the log" "$SECRETS" 0
expect "nor the one of Caddy's URL" "$(compose logs frp-gate 2>&1 | grep -c "$FRP_GATE_CERTIFICATE_KEY" || true)" 0

echo ""
if [ "$FAILED" -eq 0 ]; then pass "All certificate tests passed 🎉"; else fail "Some certificate tests failed"; fi
