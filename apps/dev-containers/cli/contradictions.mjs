// What the schema cannot say about dev-containers.json: how its parts fit together.

import { endpointsOf } from './addresses.mjs';
import { forwardsOf } from './forwards.mjs';
import { atSlot, MAX_PORT, SLOT_STEP, slotsOf } from './slots.mjs';

const repeated = (values) => [...new Set(values.filter((value, index) => values.indexOf(value) !== index))];

/** Every host port with who has it, as in slot 1 */
const hostPortsOf = ({ apps, services }) => Object.entries({ apps, services }).flatMap(([kind, items]) => Object.values(items)
	.flatMap(({ name, ports, debugPorts = [] }) => [...ports, ...debugPorts].map(({ host }) => ({ owner: `${kind}.${name}`, host }))));

/** Every slot has the ports of the first one, higher by its offset: they must exist, and be no other slot's */
function slotProblems(config) {
	const ports = hostPortsOf(config);
	const numbers = new Set(ports.map(({ host }) => host));
	const at = (host, slot) => host + (slot - 1) * SLOT_STEP;
	return [
		...ports.filter(({ host }) => at(host, config.slots) > MAX_PORT)
			.map(({ owner, host }) => `${owner}: port ${host} would be ${at(host, config.slots)} in slot ${config.slots}, above ${MAX_PORT}. Use a lower port, or set "slots" to ${Math.floor((MAX_PORT - host) / SLOT_STEP) + 1}`),
		...ports.flatMap(({ owner, host }) => slotsOf(config).slice(1).filter((slot) => numbers.has(at(host, slot)))
			.map((slot) => `${owner}: port ${host} is ${at(host, slot)} in slot ${slot}, which is a port of slot 1 too`)),
	];
}

/** The ports that an app's container needs twice, in any slot */
const takenTwice = (config, name) => [...new Set(slotsOf(config).map((slot) => atSlot(config, slot)).flatMap((placed) => {
	const app = placed.apps[name];
	return repeated([...[...app.ports, ...app.debugPorts].map(({ container }) => container), ...forwardsOf(placed, app).map(({ port }) => port)]);
}))];

/** @returns {string[]} the problems of a normalized config; empty when there are none */
export function contradictionsOf(config) {
	const { apps, services, tunnel, infrastructure } = config;
	const appList = Object.values(apps);
	const serviceNames = Object.keys(services);
	const tunnelled = [...appList, ...Object.values(services)].filter(({ subdomains }) => subdomains.length);
	const endpoints = endpointsOf({ apps, services });

	return [
		...serviceNames.filter(() => !infrastructure).map((name) => `services.${name}: there is no "infrastructure" file with it`),
		...serviceNames.filter((name) => Object.hasOwn(apps, name)).map((name) => `services.${name}: an app has this name too`),
		...tunnelled.filter(() => !tunnel).map(({ name }) => `${name}: "subdomain" needs a "tunnel"`),
		...tunnelled.filter(({ ports }) => !ports.length).map(({ name }) => `${name}: "subdomain" needs "ports"`),
		...repeated(endpoints.map(({ subdomain }) => subdomain).filter((subdomain) => subdomain !== undefined)).map((subdomain) => `the subdomain "${subdomain}" is there more than once`),
		...repeated(endpoints.map(({ name }) => name)).map((name) => `"${name}" names two addresses: an app or service, and a further subdomain`),
		...[...appList, ...Object.values(services)].flatMap(({ name, checks }) => Object.keys(checks).filter((key) => !endpoints.some((endpoint) => endpoint.name === key && endpoint.target === name))
			.map((key) => key === name ? `${name}: "check" needs "ports"` : `${name}.check: "${key}" is no address of it. There are: ${endpoints.filter(({ target }) => target === name).map((endpoint) => endpoint.name).join(', ')}`)),
		...appList.flatMap(({ name, uses }) => uses.filter((service) => !Object.hasOwn(services, service)).map((service) => `apps.${name}.uses: there is no service "${service}"`)),
		...appList.filter(({ uses, egress }) => uses.length && egress === 'none').map(({ name }) => `apps.${name}: "uses" needs "egress": "public", as the firewall lets no connection out`),
		...appList.flatMap(({ name }) => takenTwice(config, name).map((port) => `apps.${name}: its container needs port ${port} twice, counting its own address and the services it uses`)),
		...slotProblems(config),
	];
}
