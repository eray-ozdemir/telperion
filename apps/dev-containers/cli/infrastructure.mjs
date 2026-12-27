// What dev-containers.json adds to the project's own Compose file: the ports and networks of its services, and the tunnel.
// It goes to Compose over stdin, as a second file on top of the project's.

import { endpointsOf, proxyName, tunnelled } from './addresses.mjs';
import { MAIN } from './checkout.mjs';
import { confinedServices } from './confined-services.mjs';
import { appNetwork, checkoutLabels, environmentLabels, LABELS } from './docker.mjs';
import { DevError } from './errors.mjs';

/** The frp client of the tunnel: https://github.com/telperiontech/telperion/tree/main/apps/docker-frp */
const FRPC_IMAGE = 'ghcr.io/telperiontech/docker-frp:1.3.2-client@sha256:4f3f826dc17b074023b9258c0c601cfca53b70370d032d42eaf24fcca75dfc66';

const networkKey = (app) => `app-${app}`;
const publish = ({ host, container }) => `127.0.0.1:${host}:${container}`;

/** The Compose service that has the network of `name`: itself, or the one whose network it shares */
function networkOwner(composed, name, asked = name) {
	const service = composed.services?.[name];
	if (!service) {
		throw new DevError(`services.${asked}: the infrastructure file has no service "${name}"`);
	}
	const shared = /^service:(.+)$/.exec(service.network_mode ?? '')?.[1];
	if (!shared && !service.networks) {
		throw new DevError(`services.${asked}: "${name}" is on no network of the infrastructure file`);
	}
	return shared ? networkOwner(composed, shared, asked) : { name, networks: service.networks };
}

/**
 * frpc's configuration. The token stays a placeholder, which frpc fills in from its environment.
 *
 * Requests go through frpc's own HTTP proxy (http2http): frps keeps idle connections for a minute, many dev servers close
 * them after seconds, and a request sent on one that is closing fails. frpc sees the closed connection and opens another.
 * It passes no other X-Forwarded header on, so that one is set here and not on the proxy.
 *
 * `wildcard_domain` is the checkout's domain. From frp-gate 1.3 on, and where it is set up for that, there is one certificate for
 * it and all names below; elsewhere nobody reads it, and each name gets its own with the first request.
 */
export function frpcConfig(config, identity) {
	const [, host, port] = /^(.*):(\d+)$/.exec(config.tunnel.server);
	return [
		`serverAddr = "${host}"`,
		`serverPort = ${port}`,
		`user = "${identity.user}"`,
		'metadatas.token = "{{ .Envs.FRP_GATE_TOKEN }}"',
		`metadatas.wildcard_domain = "${identity.base}"`,
		'transport.heartbeatInterval = 15',
		'transport.heartbeatTimeout = 60',
		'log.to = "console"',
		...tunnelled(config, identity).flatMap(({ name, target, port: { container }, domain }) => [
			'',
			'[[proxies]]',
			`name = "${proxyName(config, identity, name)}"`,
			'type = "http"',
			`customDomains = ["${domain}"]`,
			'[proxies.plugin]',
			'type = "http2http"',
			`localAddr = "${target}:${container}"`,
			'requestHeaders.set.x-forwarded-proto = "https"',
		]),
		'',
	].join('\n');
}

/**
 * The labels of the file's volumes. Compose offers to delete a volume whose definition changed, so one that exists keeps the
 * labels it was made with, whatever they are. The main checkout's get none, as 0.3 gave them none and may start the same file.
 */
const volumeLabels = (composed, existing, fresh) => Object.fromEntries(Object.entries(composed.volumes ?? {}).map(([key, { name }]) => {
	const made = existing.find((volume) => volume.name === name);
	const labels = made ? Object.fromEntries(Object.entries(LABELS).map(([label, id]) => [id, made[label]])) : fresh;
	return [key, { labels: Object.fromEntries(Object.entries(labels).filter(([, value]) => value)) }];
}));

/**
 * @param context what main.mjs knows about the checkout, with its slot; `identity` says whose tunnel, undefined for none
 * @param composed the project's Compose file as `docker compose config` shows it
 * @param existing the volumes of this Compose project that there are (environments.mjs)
 */
export function infrastructureDefinition(context, composed, existing = []) {
	const { config, identity } = context;
	const apps = Object.values(config.apps);
	const confined = confinedServices(context, composed);
	const services = Object.values(config.services).map((service) => ({ ...service, owner: networkOwner({ services: { ...composed.services, ...confined } }, service.name) }));
	const users = (name) => apps.filter(({ uses }) => uses.includes(name));

	// Two services can share one network, so theirs are gathered by its owner. Each goes by its own name on all networks.
	const owners = Object.fromEntries([...new Set(services.map(({ owner }) => owner.name))].map((name) => {
		const its = services.filter(({ owner }) => owner.name === name);
		const joined = [...new Set(its.flatMap((service) => users(service.name).map((app) => app.name)))]
			.map((app) => [networkKey(app), { aliases: its.filter((service) => users(service.name).some((user) => user.name === app)).map((service) => service.name) }]);
		return [name, { ports: its.flatMap(({ ports }) => ports.map(publish)), networks: Object.fromEntries([...Object.entries(its[0].owner.networks).map(([key, options]) => [key, { ...options, aliases: [...new Set([...options?.aliases ?? [], ...its.map((service) => service.name)])] }]), ...joined]) }];
	}));

	const labels = environmentLabels(context, 'infrastructure');
	const targets = new Set(endpointsOf(config).filter(({ subdomain }) => subdomain !== undefined).map(({ target }) => target));
	const tunnel = identity && {
		services: {
			frpc: {
				image: FRPC_IMAGE,
				labels,
				profiles: ['tunnel'],
				restart: 'unless-stopped',
				env_file: [identity.file],
				configs: [{ source: 'frpc', target: '/app/configs/frpc.toml' }],
				// One network per app, so the apps cannot reach each other through it
				networks: Object.fromEntries([
					...apps.filter(({ name }) => targets.has(name)).map(({ name }) => networkKey(name)),
					...services.filter(({ name }) => targets.has(name)).flatMap(({ owner }) => Object.keys(owner.networks)),
				].map((key) => [key, {}])),
			},
		},
		configs: { frpc: { content: frpcConfig(config, identity) } },
	};

	return {
		services: { ...Object.fromEntries(Object.keys({ ...composed.services, ...confined }).map((name) => [name, { labels, ...confined[name], ...owners[name] }])), ...tunnel?.services },
		volumes: volumeLabels(composed, existing, context.checkout === MAIN ? {} : checkoutLabels(context)),
		networks: Object.fromEntries(apps.map(({ name }) => [networkKey(name), { external: true, name: appNetwork(context, name) }])),
		...(tunnel && { configs: tunnel.configs }),
	};
}
