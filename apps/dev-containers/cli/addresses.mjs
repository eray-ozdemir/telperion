// Where the apps and services are for a browser: on this machine's localhost or, for a developer with a dev.env, behind the
// tunnel. An app without a subdomain stays on localhost either way.

import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

import { localFiles } from './checkout.mjs';
import { DevError } from './errors.mjs';
import { deviceAt } from './slots.mjs';

const DNS_LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
const PLACEHOLDER = /\$\{(DEV_[A-Z0-9_]+)\}/g;
const placeholder = (name, kind) => `DEV_${name.toUpperCase().replaceAll('-', '_')}_${kind}`;

/**
 * Who the tunnel is for, from dev.env; the device is that of the config's slot. The token is checked and never returned.
 * A worktree starts without this file, so the main checkout's stands in: it is the same developer.
 * @returns {{ file: string, user: string, device: string, base: string } | undefined} undefined without a tunnel or a dev.env
 */
export function readIdentity(root, { tunnel, slot }) {
	const file = tunnel && localFiles(root, tunnel.identity)[0];
	if (!file) {
		return undefined;
	}
	const env = parseEnv(readFileSync(file, 'utf8'));
	const device = env.DEV_DEVICE && deviceAt(env.DEV_DEVICE, slot);
	const problems = [
		...Object.entries({ FRP_GATE_USER: env.FRP_GATE_USER, DEV_DEVICE: device }).filter(([, value]) => !DNS_LABEL.test(value ?? '')).map(([key]) => `${key} must be a lowercase DNS label (a-z, 0-9, -)`),
		...['FRP_GATE_TOKEN'].filter((key) => !env[key]).map((key) => `${key} is empty`),
	];
	if (problems.length) {
		throw new DevError(`${file}:\n${problems.map((problem) => `  ${problem}`).join('\n')}`);
	}
	return { file, user: env.FRP_GATE_USER, device, base: `${device}.${env.FRP_GATE_USER}.${tunnel.zone}` };
}

/** Everything with an address: the first subdomain goes by the name of its app or service, each further one by its own, with - for a dot */
export const endpointsOf = ({ apps, services }) => [...Object.values(apps), ...Object.values(services)]
	.filter(({ ports }) => ports.length)
	.flatMap(({ name, ports: [port], subdomains: [subdomain, ...others], checks = {} }) => [
		{ name, target: name, port, subdomain },
		...others.map((other) => ({ name: other.replaceAll('.', '-'), target: name, port, subdomain: other })),
	].map((endpoint) => ({ ...endpoint, check: checks[endpoint.name] })));

const domainOf = (subdomain, base) => [subdomain, base].filter(Boolean).join('.');

/** The endpoints that the tunnel makes public, with their domain */
export const tunnelled = (config, { base }) => endpointsOf(config).filter(({ subdomain }) => subdomain !== undefined)
	.map((endpoint) => ({ ...endpoint, domain: domainOf(endpoint.subdomain, base) }));

/** The name of an endpoint's proxy. frps puts only the user before it, and one user runs clients of several projects and devices. */
export const proxyName = (config, { device }, name) => `${config.name}-${name}-${device}`;

/**
 * Every endpoint with its address for a browser, with a `proxy` where the tunnel makes it public. `check` is what `status` requests: what has a
 * subdomain speaks HTTP, so without a path of its own it is asked for its first page; nothing else is requested unasked.
 */
export function addressesOf(config, identity) {
	const domains = new Map(identity && tunnelled(config, identity).map(({ name, domain }) => [name, domain]));
	return endpointsOf(config).map(({ name, target, port, subdomain, check }) => ({
		name, target, url: new URL(domains.has(name) ? `https://${domains.get(name)}` : `http://localhost:${port.host}`),
		check: check ?? (subdomain === undefined ? undefined : '/'), checked: check !== undefined,
		proxy: domains.has(name) ? proxyName(config, identity, name) : undefined,
	}));
}

/** @returns {Map<string, string>} what the `${DEV_...}` placeholders of a template stand for */
export function placeholdersOf(config, identity) {
	return new Map(addressesOf(config, identity).flatMap(({ name, url }) => [[placeholder(name, 'URL'), url.origin], [placeholder(name, 'HOST'), url.host]]));
}

export const hasPlaceholder = (text) => text.search(PLACEHOLDER) >= 0;

/** The text with the addresses in place of its `${DEV_...}` */
export const fillIn = (text, placeholders) => text.replace(PLACEHOLDER, (_, name) => placeholders.get(name)
	?? (() => { throw new DevError(`\${${name}} is no address of dev-containers.json. There are: ${[...placeholders.keys()].join(', ')}`); })());
