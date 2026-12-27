// The commands about environments: what this checkout has (`info`, `exec`), and what all have (`list`, `prune`).

import { spawn } from 'node:child_process';

import { placeholdersOf } from './addresses.mjs';
import { existingCheckouts } from './checkout.mjs';
import { quiet } from './docker.mjs';
import { infrastructureObjects, lastSlot, objectsOf, readEnvironments } from './environments.mjs';
import { DevError } from './errors.mjs';
import { placedAt } from './slot-lease.mjs';
import { freeSlot } from './slots.mjs';

/** The Compose project and service of an app's or service's container */
const composeNames = ({ config, projects }, name) => Object.hasOwn(config.apps, name) ? [projects.apps, `${name}-app`] : [projects.infrastructure, name];

const containerOf = (context, containers, name) => {
	const [composeProject, service] = composeNames(context, name);
	return containers.find((container) => container.running && container.composeProject === composeProject && container.service === service);
};

/** What `info` prints: README.md, "For scripts". No value of a .env file and no token is part of it. */
export function describe(context, containers) {
	const { root, config, checkout, projects, identity } = context;
	const placeholders = placeholdersOf(config, identity);
	const address = (name, kind) => placeholders.get(`DEV_${name.toUpperCase().replaceAll('-', '_')}_${kind}`) ?? null;
	const item = ({ name, ports, debugPorts }) => {
		const container = containerOf(context, containers, name);
		return [name, { url: address(name, 'URL'), host: address(name, 'HOST'), ports, ...(debugPorts && { debugPorts }), running: Boolean(container), container: container?.name ?? null }];
	};
	const [apps, services] = [config.apps, config.services].map((items) => Object.fromEntries(Object.values(items).map(item)));
	return {
		name: config.name, checkout, path: root, slot: config.slot,
		running: containers.some((container) => container.checkout === checkout && container.running),
		base: identity?.base ?? null, composeProjects: projects, addresses: Object.fromEntries(placeholders), apps, services,
	};
}

/** What a container is, for a list */
const partOf = ({ app, part, service, name }) => app || (part === 'infrastructure' || !part ? service || name : part);

/** Aligned columns */
const table = (rows) => rows.map((row) => row.map((cell, index) => cell.padEnd(Math.max(...rows.map((other) => other[index].length)))).join('  ').trimEnd()).join('\n');

const STATES = { here: '', gone: ' (gone)', unknown: '' };

/** Everything of an environment, as the arguments that delete it; containers first, as they use the rest */
async function leftovers({ config }, { checkout, containers, volumes }) {
	const [networks, appNetworks] = await Promise.all([infrastructureObjects(config, checkout, 'network'), objectsOf(config, 'network')]);
	return [
		{ word: 'containers', items: containers, remove: ['rm', '--force', '--volumes'] },
		{ word: 'networks', items: [...networks, ...appNetworks.filter((network) => network.checkout === checkout)], remove: ['network', 'rm'] },
		{ word: 'volumes', items: volumes, remove: ['volume', 'rm'] },
	].filter(({ items }) => items.length);
}

/** The environments to delete: the named ones, or all whose folder is gone. One with a folder is never among them. */
export function pruned(environments, names) {
	names.filter((name) => !environments.some(({ checkout }) => checkout === name)).forEach((name) => { throw new DevError(`There is no environment "${name}". "list" shows them all.`); });
	const chosen = environments.filter(({ checkout, state }) => names.length ? names.includes(checkout) : state === 'gone');
	chosen.filter(({ state }) => state === 'here').forEach(({ checkout, path }) => { throw new DevError(`${checkout} still has its folder${path ? ` (${path})` : ''}. There, "infra reset" and "recreate" delete its data.`); });
	return chosen;
}

export const environmentCommands = {
	async info(context) {
		const containers = await objectsOf(context.config, 'container');
		const holders = containers.filter(({ running }) => running);
		const last = lastSlot(containers, context.checkout);
		const slot = last && freeSlot(context.config, context.checkout, holders, last);
		// The addresses of a slot that another checkout has by now would lead to that one
		if (!slot || (slot !== last && !holders.some(({ checkout }) => checkout === context.checkout))) {
			throw new DevError('This checkout has no address slot now. It gets one from "infra", "run", "tunnel" or "env".');
		}
		console.log(JSON.stringify(describe(placedAt(context, slot), containers), null, 2));
	},

	async exec(context, name, ...command) {
		if (!name || !command.length) {
			throw new DevError('exec <service> <command...>: the service or app, and what to run in its container');
		}
		const container = containerOf(context, await objectsOf(context.config, 'container'), name);
		if (!container) {
			throw new DevError(`${name} does not run in this checkout's environment. "infra" starts the services, "run" an app.`);
		}
		const terminal = process.stdin.isTTY && process.stdout.isTTY ? ['--tty'] : [];
		const child = spawn('docker', ['exec', '--interactive', ...terminal, container.id, ...command], { stdio: 'inherit' });
		process.exitCode = await new Promise((resolve) => child.once('exit', (code) => resolve(code ?? 1)));
	},

	async list({ root, config, checkout: own }) {
		const environments = await readEnvironments(config, existingCheckouts(root));
		const rows = environments.map(({ checkout, path, state, slot, containers, volumes }) => [
			slot ? `slot ${slot}` : '-',
			`${checkout}${checkout === own ? ' *' : ''}`,
			[...new Set(containers.filter(({ running }) => running).map(partOf))].sort().join(', ') || 'stopped',
			`${volumes.length} volume${volumes.length === 1 ? '' : 's'}`,
			`${path || 'folder unknown'}${STATES[state]}`,
		]);
		console.log(rows.length ? table(rows) : `${config.name} has no environments`);
	},

	async prune(context, ...args) {
		const deletes = args.includes('--delete');
		const unknown = args.filter((arg) => arg.startsWith('-') && arg !== '--delete');
		if (unknown.length) {
			throw new DevError(`prune has no option ${unknown.join(', ')}. There is: --delete`);
		}
		const environments = pruned(await readEnvironments(context.config, existingCheckouts(context.root)), args.filter((arg) => arg !== '--delete'));
		if (!environments.length) {
			console.log('Nothing is left of a worktree that no longer exists.');
			return;
		}
		for (const environment of environments) {
			console.log(`${environment.checkout} (${environment.path || 'folder unknown'})`);
			for (const { word, items, remove } of await leftovers(context, environment)) {
				console.log(`  ${word}: ${items.map(({ name, running }) => `${name}${running ? ' (running)' : ''}`).join(', ')}`);
				if (deletes && await quiet(...remove, ...items.map(({ id }) => id)) === null) {
					console.log('    not all could be deleted');
				}
			}
		}
		console.log(deletes ? 'Deleted.' : `Nothing is deleted yet. "prune ${[...args, '--delete'].join(' ')}" deletes these for good, the data in the volumes too.`);
	},
};
