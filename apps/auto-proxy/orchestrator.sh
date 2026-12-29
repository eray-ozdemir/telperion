#!/bin/bash

# Telperion Auto Proxy - keeps nginx in step with the running containers
#
# One reconciliation does all the work, at the start and after every Docker event:
# 1. docker-gen renders the hostnames and the nginx configuration from the running containers
# 2. Missing SSL certificates are generated
# 3. If the configuration changed and nginx accepts it, nginx reloads it without dropping connections

set -e

# Configuration
CERT_DIR="${CERT_DIR:-/etc/nginx/certs}"
NGINX_CONF="/etc/nginx/conf.d/default.conf"
NGINX_STREAM_CONF="/etc/nginx/stream.d/default.conf"
# Where docker-gen.toml puts the rendered files
STAGE_DIR="/tmp/auto-proxy"
BACKUP_DIR="/tmp/auto-proxy-backup"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
NC='\033[0m' # No Color

# Logging functions
log_info() {
    echo -e "${BLUE}[ORCHESTRATOR]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[ORCHESTRATOR]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[ORCHESTRATOR]${NC} $1"
}

log_error() {
    echo -e "${RED}[ORCHESTRATOR]${NC} $1"
}

log_event() {
    echo -e "${PURPLE}[EVENT]${NC} $1"
}

# PID tracking
NGINX_PID=""
MONITOR_PID=""

# Cleanup function
cleanup() {
    log_warning "Shutting down orchestrator..."
    if [[ -n "$MONITOR_PID" ]]; then
        kill -TERM "$MONITOR_PID" 2>/dev/null || true
    fi
    if [[ -n "$NGINX_PID" ]]; then
        log_info "Stopping nginx (PID: $NGINX_PID)"
        kill -TERM "$NGINX_PID" 2>/dev/null || true
        wait "$NGINX_PID" 2>/dev/null || true
    fi
    exit 0
}

# Set up signal handlers. The nginx base image makes `docker stop` send SIGQUIT.
trap cleanup SIGTERM SIGINT SIGQUIT

# Start nginx
start_nginx() {
    # A killed nginx leaves these behind, and would not start again with the socket in place
    rm -f /var/run/nginx.pid /var/run/nginx-health.sock

    log_info "Starting nginx..."
    nginx -g "daemon off;" &
    NGINX_PID=$!
    log_success "Nginx started (PID: $NGINX_PID)"
}

# Render the hostnames and the nginx configuration into STAGE_DIR
render() {
    mkdir -p "$STAGE_DIR"
    docker-gen -config /app/docker-gen.toml || return 1
    # docker-gen also succeeds when it could not list the containers
    [[ -f "$STAGE_DIR/hostnames" && -f "$STAGE_DIR/http.conf" && -f "$STAGE_DIR/stream.conf" ]]
}

# Generate the certificates that do not exist yet, "default" is that of unknown hostnames
ensure_certificates() {
    local hostname missing=()

    mkdir -p "$CERT_DIR"
    for hostname in default $(sort -u "$STAGE_DIR/hostnames"); do
        if [[ ! -f "$CERT_DIR/$hostname.crt" || ! -f "$CERT_DIR/$hostname.key" ]]; then
            missing+=("$hostname")
        fi
    done

    if [[ ${#missing[@]} -gt 0 ]]; then
        log_info "Generating SSL certificates for: ${missing[*]}"
        /app/generate-certs.sh "${missing[@]}" || return 1
    fi
}

# Whether the rendered configuration differs from the installed one
config_changed() {
    ! cmp -s "$STAGE_DIR/http.conf" "$NGINX_CONF" || ! cmp -s "$STAGE_DIR/stream.conf" "$NGINX_STREAM_CONF"
}

# install_config DIR: put the http.conf and stream.conf of DIR where nginx reads them
install_config() {
    cp "$1/http.conf" "$NGINX_CONF" && cp "$1/stream.conf" "$NGINX_STREAM_CONF"
}

# Bring certificates, configuration and the running nginx in line with the containers
reconcile() {
    render || {
        log_error "Failed to generate the nginx configuration"
        return 1
    }
    ensure_certificates || {
        log_error "Failed to generate SSL certificates"
        return 1
    }

    if ! config_changed; then
        log_info "Nginx configuration is up to date"
        return 0
    fi

    mkdir -p "$BACKUP_DIR"
    cp "$NGINX_CONF" "$BACKUP_DIR/http.conf"
    cp "$NGINX_STREAM_CONF" "$BACKUP_DIR/stream.conf"
    install_config "$STAGE_DIR"

    if ! nginx -t -q; then
        install_config "$BACKUP_DIR"
        log_error "Nginx rejects the new configuration, the previous one stays in use"
        return 1
    fi

    # Without a running nginx, the main loop starts it with the new configuration
    nginx -s reload || return 1
    log_success "Nginx configuration reloaded"
}

# Print a line for every change of the running containers or their networks. The first line, and
# the one after a lost connection, stands for what changed while nobody was listening.
docker_events() {
    local since
    while true; do
        since=$(date +%s)
        echo "synchronize"
        docker events --since "$since" \
            --filter event=start --filter event=stop --filter event=die \
            --filter event=connect --filter event=disconnect \
            --format '{{.Type}} {{.Action}} {{or .Actor.Attributes.name .Actor.ID}}' || true
        log_warning "Docker event stream ended, connecting again..." >&2
        sleep 5
    done
}

# Reconcile after Docker events
monitor_docker_events() {
    local event
    docker_events | while read -r event; do
        log_event "$event"
        # Events come in bursts: take the rest of this one along, within reason
        for _ in {1..20}; do
            read -r -t 0.5 event || break
            log_event "$event"
        done
        reconcile || true
    done
}

# Main function
main() {
    log_info "🚀 Starting Telperion Auto Proxy Orchestrator..."

    # The first configuration is installed as it is: nginx then says itself what is wrong with it,
    # and the container is unhealthy until that is solved.
    render || {
        log_error "Failed to generate the initial nginx configuration"
        exit 1
    }
    ensure_certificates || {
        log_error "Failed to generate SSL certificates during startup"
        exit 1
    }
    install_config "$STAGE_DIR"
    start_nginx

    log_info "📡 Watching Docker events..."
    monitor_docker_events &
    MONITOR_PID=$!

    # Keep the script running and monitor nginx
    while true; do
        # In the background, so that a signal does not have to wait for it
        sleep 10 &
        wait $! || true

        if ! kill -0 "$NGINX_PID" 2>/dev/null; then
            log_warning "Nginx process died, restarting..."
            start_nginx
        fi
    done
}

# Run main function
main "$@"
