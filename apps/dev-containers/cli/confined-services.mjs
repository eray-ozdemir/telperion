// Services with `"egress": "none"`: the network of such a service moves to a container next to it, `<service>-net`, that holds the
// firewall (image/bin/confine-network), as an app's does. The service has no right to change it.

import { DevError } from './errors.mjs';

/** Compose merges the networks of two files; this takes those of the first away. It is a YAML tag, so `serializeResets` writes it. */
const RESET = '!reset null';
export const serializeResets = (text) => text.replaceAll(JSON.stringify(RESET), RESET);

/** What Docker refuses for a container that has the network of another one */
const NOT_WITH_SHARED_NETWORK = ['hostname', 'domainname', 'mac_address', 'links', 'external_links', 'dns', 'dns_opt', 'dns_search', 'extra_hosts', 'expose'];

const isSet = (value) => value !== undefined && value !== null && Object.keys(Object(value)).length > 0;

function problemsOf(composed, name) {
	const service = composed.services[name];
	const net = `${name}-net`;
	return [
		...[service.network_mode].filter(Boolean).map((mode) => `the infrastructure file has "network_mode: ${mode}" for it. Remove that: the tool adds the container that has its network.`),
		...[net].filter((key) => Object.hasOwn(composed.services, key)).map((key) => `the infrastructure file has a service "${key}", the name of the container that the tool adds. Remove it if it is a firewall, or rename it.`),
		...Object.entries(composed.services).filter(([, { network_mode: mode }]) => mode === `service:${name}`).map(([key]) => `"${key}" shares its network. Let "${key}" use a network of the file.`),
		...NOT_WITH_SHARED_NETWORK.filter((key) => isSet(service[key])).map((key) => `Docker does not allow "${key}" for a container behind the firewall. Remove it.`),
	].map((problem) => `services.${name}.egress: ${problem}`);
}

/**
 * What the CLI adds to the infrastructure file for the services without a way out: their own changes, and the containers next to them
 * @param composed the project's Compose file as `docker compose config` shows it
 * @returns {Record<string, object>} by the name of the Compose service; empty when no service is confined
 */
export function confinedServices({ config, image }, composed) {
	const names = Object.values(config.services).filter(({ name, egress }) => egress && Object.hasOwn(composed.services, name)).map(({ name }) => name);
	const problems = names.flatMap((name) => problemsOf(composed, name));
	if (problems.length) {
		throw new DevError(problems.join('\n'));
	}
	return Object.fromEntries(names.flatMap((name) => {
		const { networks, restart, profiles } = composed.services[name];
		const net = `${name}-net`;
		return [
			[name, { network_mode: `service:${net}`, networks: RESET, depends_on: { [net]: { condition: 'service_healthy', restart: true } } }],
			[net, {
				image, pull_policy: 'never', init: true, read_only: true, user: 'root', cap_drop: ['ALL'], cap_add: ['NET_ADMIN'], security_opt: ['no-new-privileges:true'],
				...(restart && { restart }), ...(profiles && { profiles }),
				command: ['confine-network'],
				environment: { EGRESS: config.services[name].egress },
				tmpfs: ['/tmp', '/run'],
				healthcheck: { test: ['CMD', 'test', '-e', '/tmp/ready'], start_period: '60s', start_interval: '200ms', interval: '60s' },
				mem_limit: '64m',
				networks,
			}],
		];
	}));
}
