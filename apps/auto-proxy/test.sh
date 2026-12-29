#!/bin/bash
# Auto Proxy Test Suite
# Tests the image: architectures, first start, containers that change while it runs, health check.
#
# Everything it creates is named auto-proxy-test-<pid>-*, and only that is removed again. No port is
# published: requests are made inside the proxy container. The test groups run at the same time.

set -e

# Keep Git Bash from rewriting container paths
export MSYS_NO_PATHCONV=1

cd "$(dirname "${BASH_SOURCE[0]}")"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Test configuration
RUN="auto-proxy-test-$$"
IMAGE="$RUN:local"
# The service behind the proxy. It answers /health with 404, so it is "unhealthy" to a probe.
BACKEND_IMAGE="${BACKEND_IMAGE:-nginx:1.25-alpine}"
CLEANUP_ON_SUCCESS="${CLEANUP_ON_SUCCESS:-true}"
VERBOSE="${VERBOSE:-false}"
TIMEOUT="${TIMEOUT:-90}"
LOG_DIR=$(mktemp -d)

# Logging functions
log_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

log_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

log_error() {
    echo -e "${RED}❌ $1${NC}"
}

log_test() {
    echo -e "${BLUE}🧪 $1${NC}"
}

# Cleanup function
cleanup() {
    local exit_code=$?
    log_info "Cleaning up test resources..."

    local containers networks images
    containers=$(docker ps -aq --filter "name=^/$RUN-")
    networks=$(docker network ls -q --filter "name=^$RUN-")
    # shellcheck disable=SC2086
    [ -z "$containers" ] || docker rm -fv $containers >/dev/null 2>&1 || true
    # shellcheck disable=SC2086
    [ -z "$networks" ] || docker network rm $networks >/dev/null 2>&1 || true
    if [ "$CLEANUP_ON_SUCCESS" = "true" ] || [ $exit_code -ne 0 ]; then
        images=$(docker image ls --format '{{.Repository}}:{{.Tag}}' "$RUN")
        # shellcheck disable=SC2086
        [ -z "$images" ] || docker rmi $images >/dev/null 2>&1 || true
    fi
    rm -rf "$LOG_DIR"

    if [ $exit_code -eq 0 ]; then
        log_success "All tests completed successfully!"
    else
        log_error "Tests failed with exit code $exit_code"
    fi
    exit $exit_code
}
trap cleanup EXIT

# start_proxy NAME [docker run args...]: without a restart policy, so a failed start stays failed
start_proxy() {
    local name=$1; shift
    docker run -d --name "$RUN-$name" \
        -v /var/run/docker.sock:/tmp/docker.sock:ro \
        -e DHPARAM_BITS=512 \
        --health-interval=1s --health-start-period=1s --health-retries=2 \
        "$@" "$IMAGE" >/dev/null
}

# start_service NAME NETWORK HOST_MAPPING [docker run args...]
start_service() {
    local name=$1 network=$2 mapping=$3; shift 3
    docker run -d --name "$RUN-$name" --network "$RUN-$network" -e HOST_MAPPING="$mapping" "$@" "$BACKEND_IMAGE" >/dev/null
}

# request PROXY HOSTNAME [curl args...]: the status code of a request over HTTPS that trusts only the hostname's own certificate
request() {
    local proxy=$1 hostname=$2; shift 2
    docker exec "$RUN-$proxy" curl -s -o /dev/null -w '%{http_code}' --max-time 3 \
        --cacert "/etc/nginx/certs/$hostname.crt" --resolve "$hostname:443:127.0.0.1" "$@" "https://$hostname/" 2>/dev/null || true
}

# wait_for EXPECTED COMMAND...: until the output of COMMAND is EXPECTED
wait_for() {
    local expected=$1 actual deadline=$((SECONDS + TIMEOUT)); shift
    while true; do
        actual=$("$@")
        [ "$actual" = "$expected" ] && return 0
        [ $SECONDS -lt $deadline ] || break
        sleep 0.5
    done
    log_error "Got '$actual' instead of '$expected' after ${TIMEOUT}s: $*"
    return 1
}

inspect() {
    docker inspect -f "$2" "$RUN-$1"
}

health() {
    inspect "$1" '{{.State.Health.Status}}'
}

# The status of a request to a port in the container that is not HTTPS
request_port() {
    docker exec "$RUN-$1" curl -s -o /dev/null -w '%{http_code}' --max-time 3 "http://127.0.0.1:$2/" 2>/dev/null || true
}

# A carriage return in a script is a command of its own, or the end of a line continuation
test_line_endings() {
    log_test "Testing line endings..."
    local found
    found=$(docker run --rm --entrypoint sh "$IMAGE" -c "grep -rl \$(printf '\r') /app /etc/nginx/nginx.conf || true")
    if [ -n "$found" ]; then
        log_error "Carriage returns in the image: $found"
        return 1
    fi
    log_success "No carriage returns in the image's files"
}

# test_architecture ARCH: docker-gen is built for the same machine as the image's own programs.
# Compares the ELF headers, since an emulator would run a wrong one as well.
test_architecture() {
    log_test "Testing the $1 image..."
    docker build --quiet --platform "linux/$1" -t "$RUN:$1" . >/dev/null
    local machines
    machines=$(docker run --rm --platform "linux/$1" --entrypoint sh "$RUN:$1" -c '
        for file in /usr/local/bin/docker-gen /bin/busybox; do od -An -j18 -N2 -tx1 $file | tr -d " "; done
        docker-gen -version >/dev/null && echo runs' | xargs)
    local expected
    case "$1" in
        amd64) expected=3e00 ;;
        arm64) expected=b700 ;;
    esac
    if [ "$machines" != "$expected $expected runs" ]; then
        log_error "ELF machines of docker-gen and busybox in the $1 image are '$machines', expected $expected"
        return 1
    fi
    log_success "docker-gen in the $1 image is an $1 program and runs"
}

test_first_start() {
    log_test "Testing the first start..."
    docker network create "$RUN-first" >/dev/null
    start_service first-app first "HTTP:::first.example.com:::80"
    start_proxy first-proxy --network "$RUN-first"

    wait_for 200 request first-proxy first.example.com
    [ "$(inspect first-proxy '{{.State.Status}} {{.RestartCount}}')" = "running 0" ]
    log_success "The first start serves a container over HTTPS, without a restart"

    local before=$SECONDS
    docker stop --time 30 "$RUN-first-proxy" >/dev/null
    if [ $((SECONDS - before)) -ge 25 ]; then
        log_error "The proxy does not stop when it is told to"
        return 1
    fi
    log_success "The proxy stops when it is told to"

    docker start "$RUN-first-proxy" >/dev/null
    wait_for 200 request first-proxy first.example.com
    log_success "It starts again with the files of the first start"

    # The first start with AUTO_SSL=false needs this one
    docker run --rm --entrypoint /app/generate-certs.sh "$IMAGE" default >/dev/null
    log_success "The certificate script succeeds"
}

test_running_changes() {
    log_test "Testing containers that change while the proxy runs..."
    docker network create "$RUN-late" >/dev/null
    start_service early-app late "HTTP:::early.example.com:::80"
    start_proxy late-proxy --network "$RUN-late"
    wait_for 200 request late-proxy early.example.com
    local nginx
    nginx=$(docker exec "$RUN-late-proxy" cat /var/run/nginx.pid)

    start_service late-app late "HTTP:::late.example.com:::80"
    wait_for 200 request late-proxy late.example.com
    log_success "A container started after the proxy is served"

    # An HTTP server is enough as a "database": the proxy passes TCP through
    start_service late-db late "DATABASE:::db.example.com:::25432"
    docker exec "$RUN-late-db" sh -c 'echo "server { listen 25432; return 200; }" > /etc/nginx/conf.d/db.conf && nginx -s reload' 2>/dev/null
    wait_for 200 request_port late-proxy 25432
    log_success "So is a database on a port that nginx did not listen on yet"

    # Another container takes the address, so that the new one gets a different one
    docker rm -f "$RUN-late-app" >/dev/null
    docker run -d --name "$RUN-placeholder" --network "$RUN-late" "$BACKEND_IMAGE" >/dev/null
    start_service late-app late "HTTP:::late.example.com:::80" -e "CUSTOM_HEADERS=X-Again=yes"
    wait_for 200 request late-proxy late.example.com
    log_success "A container that comes back with another address is served"

    docker rm -f "$RUN-late-app" >/dev/null
    wait_for 503 request late-proxy late.example.com -k
    log_success "The hostname of a removed container is forgotten"

    if [ "$(docker exec "$RUN-late-proxy" cat /var/run/nginx.pid)" != "$nginx" ]; then
        log_error "The proxy or its nginx restarted"
        return 1
    fi
    log_success "All of that without a restart of the proxy or its nginx"
}

test_networks_and_rejection() {
    log_test "Testing several networks, and a configuration that nginx rejects..."
    docker network create "$RUN-shared" >/dev/null
    # Sorts before the shared network, so that taking the first one would be wrong
    docker network create "$RUN-elsewhere" >/dev/null
    start_service base-app shared "HTTP:::base.example.com:::80"
    start_proxy shared-proxy --network "$RUN-shared"
    wait_for 200 request shared-proxy base.example.com

    start_service networks-app elsewhere "HTTP:::networks.example.com:::80"
    docker network connect "$RUN-shared" "$RUN-networks-app"
    wait_for 200 request shared-proxy networks.example.com
    log_success "A container in several networks is reached in the one it shares with the proxy"

    docker exec "$RUN-shared-proxy" sh -c 'echo "no_such_directive;" > /etc/nginx/conf.d/broken.conf'
    start_service kept-app shared "HTTP:::kept.example.com:::80"
    wait_for 1 rejections shared-proxy
    [ "$(request shared-proxy base.example.com)" = 200 ]
    docker exec "$RUN-shared-proxy" rm /etc/nginx/conf.d/broken.conf
    docker restart "$RUN-kept-app" >/dev/null
    wait_for 200 request shared-proxy kept.example.com
    log_success "A configuration that nginx rejects leaves the previous one in use"
}

# 1 once the proxy logged that nginx rejects a configuration
rejections() {
    docker logs "$RUN-$1" 2>&1 | grep -q "Nginx rejects the new configuration" && echo 1 || echo 0
}

test_healthcheck() {
    log_test "Testing the health check..."
    docker network create "$RUN-health" >/dev/null
    start_service health-app health "HTTP:::health.example.com:::80"
    # Not port 80, which the health check must not need
    start_proxy health-proxy --network "$RUN-health" -e HTTP_PORTS=8080

    wait_for 200 request health-proxy health.example.com
    [ "$(docker exec "$RUN-health-proxy" curl -s -o /dev/null -w '%{http_code}' -H 'Host: health.example.com' http://127.0.0.1:8080/health)" = 404 ]
    wait_for healthy health health-proxy
    log_success "Healthy although the service answers /health with an error"

    docker rm -f "$RUN-health-app" >/dev/null
    wait_for 503 request health-proxy health.example.com -k
    sleep 4
    [ "$(health health-proxy)" = healthy ]
    log_success "Healthy without the service"

    docker exec "$RUN-health-proxy" killall -STOP nginx
    wait_for unhealthy health health-proxy
    docker exec "$RUN-health-proxy" killall -CONT nginx
    wait_for healthy health health-proxy
    log_success "Unhealthy while nginx does not answer"

    docker exec "$RUN-health-proxy" killall -KILL nginx
    wait_for 503 request health-proxy health.example.com -k
    wait_for healthy health health-proxy
    log_success "A killed nginx is started again"
}

# Runs every test at the same time (so each needs hostnames of its own: every proxy sees all containers), each with its output in a file of its own
run_tests() {
    local pids=() names=() failed=0 i test
    for test in "$@"; do
        # shellcheck disable=SC2086
        (trap - EXIT; set -e; $test) >"$LOG_DIR/$test" 2>&1 &
        pids+=($!)
        names+=("$test")
    done
    for i in "${!pids[@]}"; do
        if ! wait "${pids[$i]}"; then
            log_error "${names[$i]} failed"
            failed=1
        fi
        cat "$LOG_DIR/${names[$i]}"
    done
    if [ $failed -ne 0 ] || [ "$VERBOSE" = "true" ]; then
        for i in $(docker ps -a --filter "name=^/$RUN-.*-proxy$" --format '{{.Names}}'); do
            echo "📋 $i logs:"
            docker logs "$i" 2>&1 | grep -v '\[notice\]' | tail -40 || true
            echo "📋 $i upstreams:"
            docker exec "$i" grep -A4 '^upstream' /etc/nginx/conf.d/default.conf || true
        done
    fi
    return $failed
}

# Main test execution
main() {
    echo "🚀 Auto Proxy Test Suite"
    echo "========================"
    echo "Test run: ${RUN}"
    echo "Cleanup: ${CLEANUP_ON_SUCCESS}"
    echo "Verbose: ${VERBOSE}"
    echo ""

    log_info "Building the image..."
    docker build --quiet -t "$IMAGE" . >/dev/null
    docker image inspect "$BACKEND_IMAGE" >/dev/null 2>&1 || docker pull --quiet "$BACKEND_IMAGE" >/dev/null

    run_tests test_line_endings "test_architecture amd64" "test_architecture arm64" \
        test_first_start test_running_changes test_networks_and_rejection test_healthcheck

    log_success "All tests passed! 🎉"
}

# Check if Docker is available
if ! command -v docker &> /dev/null; then
    log_error "Docker is not installed or not in PATH"
    exit 1
fi

# Check if Docker daemon is running
if ! docker info &> /dev/null; then
    log_error "Docker daemon is not running"
    exit 1
fi

# Run main function
main "$@"
