# Docker FRP

[![GitHub Container Registry](https://img.shields.io/badge/ghcr.io-docker--frp-blue)](https://github.com/telperiontech/telperion/pkgs/container/docker-frp)
[![License](https://img.shields.io/badge/license-Apache%202.0-green.svg)](LICENSE)
[![FRP Version](https://img.shields.io/badge/frp-v0.72.0-brightgreen.svg)](https://github.com/fatedier/frp)

[frp](https://github.com/fatedier/frp) in a container, as the server (`frps`) or the client (`frpc`). It starts from a few
environment variables or from your own configuration file, masks secrets in the configuration it logs, refuses well-known
passwords, and has a health check.

The images are built on Alpine Linux, for `linux/amd64` and `linux/arm64`.

| Image | Contents |
| --- | --- |
| `ghcr.io/telperiontech/docker-frp:latest` | Server and client; `MODE` chooses, `server` by default |
| `ghcr.io/telperiontech/docker-frp:server` | Only the server |
| `ghcr.io/telperiontech/docker-frp:client` | Only the client |

A release has its version as a tag too: `<version>`, `<version>-server` and `<version>-client`.

## Quick start

The server receives the requests from the internet and passes them to the clients, which run next to your services.

A server, on a machine with a public address:

```bash
docker run -d --name frps --restart unless-stopped \
  -p 7000:7000 -p 7500:7500 -p 80:8080 -p 443:8443 \
  -e DASHBOARD_PASSWORD=your_strong_password \
  -e AUTH_TOKEN=your_random_token \
  ghcr.io/telperiontech/docker-frp:server
```

| Port | |
| --- | --- |
| `7000` | Clients connect here |
| `7500` | The dashboard, `http://localhost:7500` |
| `8080`, `8443` | Requests for `http` and `https` proxies |

A `tcp` or `udp` proxy also needs its `remotePort` published.

A client, next to the service it makes public. Its proxies are in a `frpc.toml` that you mount; start from
[`frpc-example.toml`](examples/frpc-example.toml):

```bash
docker run -d --name frpc --restart unless-stopped \
  -v ./frpc.toml:/app/configs/frpc.toml:ro \
  -e FRP_TOKEN=your_random_token -e ADMIN_PASSWORD=your_strong_password \
  ghcr.io/telperiontech/docker-frp:client
```

In that container `127.0.0.1` is the container itself. For a service on the machine use `localIP = "host.docker.internal"` (Docker
Desktop) or `--network host` (Linux).

The examples:

| File | |
| --- | --- |
| [`compose.yml`](examples/compose.yml) | server and client with Docker Compose |
| [`frpc-example.toml`](examples/frpc-example.toml) | a client configuration with one proxy of each kind |
| [`frps-tls.toml`](examples/frps-tls.toml) | a server configuration that only accepts TLS, with metrics |
| [`kubernetes.yml`](examples/kubernetes.yml) | the server as a Deployment with a Service |

## Configuration

frp reads one file: `/app/configs/frps.toml` on the server, `/app/configs/frpc.toml` on the client. There are two ways to it.

**Your own file:** mount it there. It is used as it is, and the [environment variables](#environment-variables) do not change it. All
of [frp's options](https://github.com/fatedier/frp#readme) are available this way, among them proxies, TLS, the log level and metrics.

**Generated:** when there is no file, the container writes one from the environment variables at its first start. A generated client
configuration has no proxies: it connects and opens the admin UI, where you can edit the configuration.

**A file that exists is never generated again.** `/app/configs` is a volume, so after the first start a changed `AUTH_TOKEN` or
password does nothing until you delete the file, or edit it, and restart the container. The log then says `Using existing configuration`.

To keep the generated file where you can edit it, mount the folder:

```bash
docker run -d -v ./frp-configs:/app/configs \
  -e DASHBOARD_PASSWORD=your_strong_password -e AUTH_TOKEN=your_random_token \
  -p 7000:7000 -p 7500:7500 ghcr.io/telperiontech/docker-frp:server
```

### Passwords and tokens

- **Passwords are required** for a generated configuration: the container does not start when `DASHBOARD_PASSWORD` (server) or
  `ADMIN_PASSWORD` (client) is empty or `admin`. A file of your own is not checked.
- **Without a token** the server accepts every client. Leave `AUTH_TOKEN` out only when frps uses [frp-gate](../frp-gate) as its auth
  plugin, which checks a token for each client.

### Secrets in your own file

Write secrets as `{{ .Envs.NAME }}`, frp's own placeholder for an environment variable, and they stay out of the file:

```toml
[auth]
method = "token"
token = "{{ .Envs.FRP_TOKEN }}"
```

At its start the container logs the configuration with secrets masked. The value of every key whose last part contains `token`,
`password`, `passwd`, `secret` or `key` becomes `"***"`, and so does the key in an frp-gate plugin path (`/frps/***`). Placeholders are
logged as they are. The file itself is not changed.

### With frp-gate

A client of an [frp-gate](../frp-gate) server needs a file of its own, with `user` and `metadatas.token = "{{ .Envs.FRP_GATE_TOKEN }}"`.
The frp-gate documentation has the whole setup.

## Environment variables

`MODE` chooses between server and client in the `latest` image; the `server` and `client` images have it set. The others are read
only when the configuration is [generated](#configuration).

### Server

| Variable | Default | Meaning |
| --- | --- | --- |
| `MODE` | `server` | `server` starts the server |
| `BIND_PORT` | `7000` | Port the clients connect to |
| `AUTH_TOKEN` | (none) | Token the clients must have. Without it every client is accepted. |
| `DASHBOARD_PORT` | `7500` | Port of the dashboard |
| `DASHBOARD_USER` | `admin` | User name for the dashboard |
| `DASHBOARD_PASSWORD` | (required) | Password for the dashboard; not `admin` |
| `VHOST_HTTP_PORT` | `8080` | Port for requests to `http` proxies |
| `VHOST_HTTPS_PORT` | `8443` | Port for requests to `https` proxies |

### Client

| Variable | Default | Meaning |
| --- | --- | --- |
| `MODE` | `server` | `client` starts the client; needed only in the `latest` image |
| `SERVER_ADDR` | `x.x.x.x` | Address of the server; set it |
| `SERVER_PORT` | `7000` | The server's `BIND_PORT` |
| `AUTH_TOKEN` | (none) | The server's token |
| `ADMIN_PORT` | `7400` | Port of the admin UI |
| `ADMIN_USER` | `admin` | User name for the admin UI |
| `ADMIN_PASSWORD` | (required) | Password for the admin UI; not `admin` |

The log level and TLS have no variable. `LOG_LEVEL`, `TLS_ENABLE`, `TLS_CERT_FILE` and `TLS_KEY_FILE`, which earlier versions of this
page and of `--help` named, have no effect: set `log.level` and `transport.tls` in your own file, as in [`frps-tls.toml`](examples/frps-tls.toml).

## Operation

### Health check

Every image has a Docker `HEALTHCHECK`, which runs every 30 seconds. It reads the configuration in `/app/configs`:

| Mode | Healthy when |
| --- | --- |
| server | `frps` runs and its `bindPort` accepts a connection |
| client | `frpc` runs and, if the admin UI is enabled, its port accepts a connection |

A port written as `{{ .Envs.NAME }}` is not checked. The check does not say whether the client is logged in to its server: the admin UI
and the server's dashboard do.

```bash
docker inspect -f '{{.State.Health.Status}}' frps

# frp's own APIs
curl -u admin:your_strong_password http://localhost:7500/api/serverinfo   # server
curl -u admin:your_strong_password http://localhost:7400/api/status       # client: its proxies
```

Versions up to 1.3.0 need `--init`, or `init: true` in Compose: without it their health check leaves processes behind, until
the container has too many after about a day and every check fails with `procReady not received`.

### Troubleshooting

- **The container exits at once:** `docker logs` names the reason, usually a missing `DASHBOARD_PASSWORD` or `ADMIN_PASSWORD`.
- **A changed variable has no effect:** the configuration exists already, see [Configuration](#configuration).
- **The client does not log in:** compare the tokens, and check that the server's port 7000 is reachable (`nc -vz your-server 7000`).
- **A tcp proxy is not reachable:** its `remotePort` has to be published on the server's container and open in the firewall.

The configuration that frp runs with, secrets included:

```bash
docker exec frps cat /app/configs/frps.toml
docker exec frpc cat /app/configs/frpc.toml
```

`docker run --rm ghcr.io/telperiontech/docker-frp --help` prints a short overview.

## Development

```bash
docker build --target server -t telperiontech/docker-frp:server apps/docker-frp   # or client, or both
apps/docker-frp/test.sh                                                           # builds all three and tests them
MSYS_NO_PATHCONV=1 ./test.sh                                                      # in Git Bash on Windows
```

The test needs `jq`: it builds the images with the commands of the Nx targets in `project.json`.
`VERBOSE=true` shows more, `CLEANUP_ON_SUCCESS=false` keeps what the test made, and `TEST_TAG` names its images. The samples for the masking of
secrets are in `test/mask/`.

The Dockerfile also builds for `linux/arm/v7`, `linux/arm/v6` and `linux/386` (`--platform`); these are not published. Build
args: `FRP_VERSION`, `VERSION` and `BUILD_DATE`; the release sets the last two, which end up in the labels and the first lines of the log.

A tag `docker-frp-v<x.y.z>` publishes the images. See the [contributing guide](../../CONTRIBUTING.md).

## License

[Apache-2.0](LICENSE), like [frp](https://github.com/fatedier/frp) itself.
