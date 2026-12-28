# Auto Proxy

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![GitHub Container Registry](https://img.shields.io/badge/ghcr.io-auto--proxy-blue)](https://github.com/telperiontech/telperion/pkgs/container/auto-proxy)

An nginx reverse proxy for local development that configures itself from your containers. A container says which hostname it
answers to in one environment variable, `HOST_MAPPING`, and is then reachable there over HTTP and HTTPS, with a self-signed
certificate that is made for it. gRPC services and databases go through the same proxy.

It is built on nginx and [docker-gen](https://github.com/nginx-proxy/docker-gen), and inspired by
[nginx-proxy](https://github.com/nginx-proxy/nginx-proxy). It is meant for development machines: the certificates are
self-signed, and the proxy reads the Docker socket.

## Quick start

Start the proxy next to your services and give each of them a hostname.

1. Save [`compose.yml`](examples/compose.yml), replace the images with yours and run `docker compose up -d`.
2. Point the hostnames at your machine, in `/etc/hosts` or `C:\Windows\System32\drivers\etc\hosts`:

```text
127.0.0.1 web.myapp.local api.myapp.local db.myapp.local
```

Then the services answer at:

| Address | Service |
| --- | --- |
| `http://web.myapp.local`, `https://web.myapp.local` | `web` |
| `http://api.myapp.local`, `https://api.myapp.local` | `api` |
| `api.myapp.local:50051` | The gRPC port of `api`, without TLS |
| `db.myapp.local:5432` | `postgres` |

The browser warns about the self-signed certificates until you trust them; they are in the `auto_proxy_certs` volume.

The examples:

| File | |
| --- | --- |
| [`compose.yml`](examples/compose.yml) | the proxy with a web app, an API with gRPC, and a database |
| [`custom-headers.yml`](examples/custom-headers.yml) | pgAdmin and Grafana behind the proxy, with request headers of their own |
| [`static-proxies.yml`](examples/static-proxies.yml) | hostnames for services that do not run in Docker |

To run the proxy without Compose:

```bash
docker network create app-network
docker run --detach --name telperion-auto-proxy --restart unless-stopped \
  --network app-network \
  --publish 80:80 --publish 443:443 \
  --volume /var/run/docker.sock:/tmp/docker.sock:ro \
  ghcr.io/telperiontech/auto-proxy

docker run --detach --network app-network \
  --env HOST_MAPPING="HTTP:::web.myapp.local:::8080" \
  your-web-app
```

- **The socket** belongs at `/tmp/docker.sock` in the container.
- **The network:** the proxy connects to the containers' own addresses, so it has to share a network with them. A service needs
  no published ports. In a container with several networks, the first one counts.
- **The restart policy** is needed, see [Known limits](#known-limits).

## Mapping containers

`HOST_MAPPING` is set on your service's container, not on the proxy. It names a protocol, a hostname and a port:

```text
HOST_MAPPING=PROTOCOL:::HOSTNAME:::PORT,PROTOCOL:::HOSTNAME:::PORT,...
```

`PORT` is the port inside the container. A container can have several mappings:

```bash
HOST_MAPPING="HTTP:::api.myapp.local:::3000,GRPC:::api.myapp.local:::50051"
```

There are three protocols; mappings with any other name are ignored.

| Protocol | The proxy listens on | |
| --- | --- | --- |
| `HTTP` | `HTTP_PORTS` and `HTTPS_PORTS` | By hostname. HTTP is not redirected to HTTPS. |
| `GRPC` | `GRPC_PORTS` | By hostname, HTTP/2 without TLS |
| `DATABASE` | The mapping's own `PORT` | TCP passthrough, for PostgreSQL, MySQL, Redis, MongoDB and the like |

Containers with exactly the same mapping share its requests (nginx round robin).

### HTTP

WebSockets and server-sent events work without configuration: the connection is upgraded, responses are not buffered, and a
quiet connection stays open for an hour. The service gets these request headers:

| Header | Value |
| --- | --- |
| `Host` | The requested host, with its port |
| `X-Real-IP`, `X-Forwarded-For` | The address of the client |
| `X-Forwarded-Proto`, `X-Scheme` | `http` or `https` |
| `X-Forwarded-Port` | The port the request came in on |
| `X-Original-URI` | The requested path and query |

Every response gets `Strict-Transport-Security` and `X-Content-Type-Options: nosniff`.

### gRPC

```bash
grpcurl -plaintext api.myapp.local:50051 list
```

A call may be silent for 30 seconds; after that the proxy ends it.

### Databases

The connection goes to the database as it is, so sign-in and TLS are between the client and the database. Publish the port on
the proxy (`--publish 5432:5432`).

TCP has no hostname: **the port alone decides**. Two databases on the same port cannot be told apart, and the first one gets every
connection. Give the second one another port in its container. A connection without traffic is closed after 60 seconds.

## Custom headers

`CUSTOM_HEADERS`, next to `HOST_MAPPING` on the service's container, adds headers to the requests it gets.

```bash
CUSTOM_HEADERS="X-Script-Name=/pgadmin,X-Custom-Header=value"
```

- Only for `HTTP` mappings, not for static proxies.
- A value cannot contain `,` or `=`; a header with a second `=` is left out.
- Of several containers with the same mapping, the headers of the first one count.

## Static proxies

`STATIC_PROXIES`, on the proxy itself, gives a hostname to something that is not a container with a `HOST_MAPPING`: a server on
the host, in the network or on the internet.

```text
STATIC_PROXIES=PROTOCOL:::HOSTNAME:::PROXY_PORT=>TARGET_HOST:::TARGET_PORT,...
```

```bash
# A dev server on this machine, and a Redis elsewhere
STATIC_PROXIES="HTTP:::app.myapp.local:::443=>host.docker.internal:::4000,DATABASE:::cache.myapp.local:::6379=>redis.example.com:::6379"
```

- The protocols are those of [`HOST_MAPPING`](#mapping-containers). `PROXY_PORT` is the port the proxy listens on for `DATABASE`; `HTTP` and
  `GRPC` listen on their usual ports, whatever it says, but it cannot be left out.
- The target is reached over plain HTTP, also at port 443.
- nginx looks up the target's name when it starts, and does not start when there is no such name.

## Environment variables

Two variables belong on your services' containers, the others on the proxy's.

On your services' containers:

| Variable | Meaning |
| --- | --- |
| `HOST_MAPPING` | Hostnames and ports of the container, see [Mapping containers](#mapping-containers) |
| `CUSTOM_HEADERS` | Request headers to add, see [Custom headers](#custom-headers) |

On the proxy's container:

| Variable | Default | Meaning |
| --- | --- | --- |
| `STATIC_PROXIES` | (empty) | Hostnames for targets that are no containers, see [Static proxies](#static-proxies) |
| `HTTP_PORTS` | `80,8080` | Ports for HTTP, separated by commas |
| `HTTPS_PORTS` | `443` | Ports for HTTPS |
| `GRPC_PORTS` | `50051,9000` | Ports for gRPC |
| `ENABLE_IPV6` | `false` | `true` also listens on IPv6, for HTTP, HTTPS and gRPC |
| `AUTO_SSL` | `true` | `false` makes no certificates, see [Certificates](#certificates) |
| `CERT_VALIDITY_DAYS` | `365` | How long a new certificate is valid |
| `KEY_SIZE` | `2048` | RSA key size of a new certificate |
| `CERT_DIR` | `/etc/nginx/certs` | Where certificates are written. nginx always reads `/etc/nginx/certs`, so leave it as it is. |
| `DHPARAM_BITS` | `2048` | Size of the Diffie-Hellman parameters that the first start generates |
| `DOCKER_HOST` | `unix:///tmp/docker.sock` | The Docker daemon to watch |

The image also sets `TARGET_HOST`, `DATABASE_PORTS`, `DEFAULT_ROOT`, `SSL_POLICY` and `SSL_KEY_SIZE`. They have no effect.

## Certificates

Every hostname gets a self-signed certificate, valid also for the names below it, when its container is first seen. They are files in
`/etc/nginx/certs`, `<hostname>.crt` and `<hostname>.key`. Mount a volume there to keep them, so that you trust them only once.

To use your own, for example from [mkcert](https://github.com/FiloSottile/mkcert), put them there under the same names: an existing
file is not replaced.

With `AUTO_SSL=false` only the default certificate is made. nginx then does not start unless there is a file for every `HTTP`
hostname, and `DATABASE` mappings do not work.

## Operation

The container's log shows what the proxy discovered, and the generated nginx configuration can be read in the container.

```bash
docker logs telperion-auto-proxy          # what was discovered, and every request
docker restart telperion-auto-proxy       # read all mappings again
docker exec telperion-auto-proxy cat /etc/nginx/conf.d/default.conf    # the generated HTTP and gRPC configuration
docker exec telperion-auto-proxy cat /etc/nginx/stream.d/default.conf  # and that of the databases
```

Database connections are logged in the container, in `/var/log/nginx/stream.log`.

**Your own nginx configuration** goes into `/etc/nginx/conf.d`, next to the generated file:

```bash
docker run ... --volume ./custom.conf:/etc/nginx/conf.d/custom.conf:ro ghcr.io/telperiontech/auto-proxy
```

**Unknown hostnames** get a 503 over HTTPS. Over HTTP they get the first configured service, or a 503 when there is none.

### Known limits

- **The first start fails.** The container exits after it made the certificates, and works once they exist. With a restart policy
  it gets there by itself, after two restarts.
- **A new hostname needs a restart of the proxy** when its container starts after the proxy: `docker restart telperion-auto-proxy`.
- **So does a container that comes back with another address**, after `docker compose up` made it again for example. Until then the
  proxy answers 502.
- **The health check** requests `/health` from the first configured service. It says `unhealthy` when that answers with an error, or when
  there is no `HTTP` mapping. The proxy itself works.
- **On arm64** the image contains an amd64 docker-gen, so the machine has to be able to run amd64 programs, as Docker Desktop does.

## Development

```bash
nx build @telperion/auto-proxy     # docker build -t telperiontech/auto-proxy:latest .
```

A tag `auto-proxy-v<x.y.z>` publishes `ghcr.io/telperiontech/auto-proxy`. See the [contributing guide](../../CONTRIBUTING.md).

## License

[MIT](LICENSE)
