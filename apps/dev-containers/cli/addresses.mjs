// Where the apps and services are for a browser: on this machine's localhost or, for a developer with a dev.env, behind the
// tunnel (identity.mjs). An app without a subdomain stays on localhost either way.

import { DevError } from './errors.mjs';

const PLACEHOLDER = /\$\{(DEV_[A-Z0-9_]+)\}/g;
const placeholder = (name, kind) => `DEV_${name.toUpperCase().replaceAll('-', '_')}_${kind}`;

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

/**
 * The name of an endpoint's proxy. frps puts only the user before it, and one user runs clients of several projects, machines and
 * checkouts. The dot between those two keeps the `api` of a worktree `v2` apart from an `api-v2` of the main checkout.
 */
export const proxyName = (config, { place }, name) => `${config.name}-${name}-${place}`;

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
