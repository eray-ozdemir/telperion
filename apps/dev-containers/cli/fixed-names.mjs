// What in a project's Compose file is the same for every checkout, so that a second one could not start, or would share it.

const entries = (object) => Object.entries(object ?? {});
const KINDS = { networks: 'network', volumes: 'volume' };

const published = ({ ports }) => (ports ?? []).filter((port) => port.published);

/**
 * @param composed the file as `docker compose config` shows it, where everything has a name
 * @param project the Compose project it was read as
 * @returns {string[]} what to change; empty when nothing is
 */
export const fixedNames = (composed, project) => [
	...entries(composed.services).filter(([, service]) => service.container_name)
		.map(([key, { container_name: name }]) => `services.${key}: remove "container_name: ${name}". Scripts reach the container with "exec ${key} <command>".`),
	...entries(composed.services).filter(([, service]) => /^container:|^host$/.test(service.network_mode ?? ''))
		.map(([key, { network_mode: mode }]) => `services.${key}: "network_mode: ${mode}" is the same for every checkout. Use networks of this file, or "service:<name>".`),
	...entries(composed.services).flatMap(([key, service]) => published(service)
		.map(({ published: host, target }) => `services.${key}: move the port "${host}:${target}" to dev-containers.json: "services": { "${key}": { "ports": ["${host}:${target}"] } }.`)),
	...Object.entries(KINDS).flatMap(([kind, word]) => entries(composed[kind]).map(([key, value]) => ({ key, ...value, own: `${project}_${key}` }))
		.filter(({ external, name, own }) => external || name !== own)
		.map(({ key, external, name }) => `${kind}.${key}: remove ${external ? '"external"' : '"name"'}, so that every checkout gets a ${word} of its own instead of "${name}".${kind === 'volumes'
			? ` "${name}" stays as it is; README.md, "From 0.3 to 0.4", shows how to copy its data.`
			: ' The networks of the apps come from "uses" and need no entry.'}`)),
];
