# The DNS of the outside world for the certificate test: an authoritative
# server for the parent zone (nsd) and a recursive resolver (unbound). Also
# the test's tools, and the root of Pebble's own API certificate.
FROM ghcr.io/letsencrypt/pebble:2.10.3 AS pebble

FROM alpine:3.24
RUN apk add --no-cache bind-tools curl nsd openssl unbound
COPY --from=pebble /test/certs/pebble.minica.pem /pebble.minica.pem
COPY nsd.conf test.example.zone /etc/nsd/
COPY unbound.conf /etc/unbound/unbound.conf
