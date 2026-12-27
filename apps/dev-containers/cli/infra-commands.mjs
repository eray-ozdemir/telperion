// The commands around the project's Compose file: `infra` and `tunnel`.

import { join } from 'node:path';

import { placeholdersOf, tunnelled } from './addresses.mjs';
import { serialize } from './compose.mjs';
import { serializeResets } from './confined-services.mjs';
import { docker, ensureNetworks, quiet, read, words } from './docker.mjs';
import { startEnvironment } from './environment.mjs';
import { infrastructureObjects } from './environments.mjs';
import { DevError } from './errors.mjs';
import { fixedNames } from './fixed-names.mjs';
import { infrastructureDefinition } from './infrastructure.mjs';
import { tidy } from './slot-lease.mjs';

function projectArguments({ root, config, projects }) {
	if (!config.infrastructure) {
		throw new DevError('dev-containers.json names no "infrastructure" file');
	}
	return ['compose', '--project-name', projects.infrastructure, '-f', join(root, config.infrastructure)];
}

/** What the file can use: the image, for a firewall of its own, and the addresses (README.md) */
const variables = ({ image, config, identity }) => ({ DEV_CONTAINERS_IMAGE: image, ...Object.fromEntries(placeholdersOf(config, identity)) });

/** Runs Compose on the project's file, with what dev-containers.json adds to it on top */
async function compose(context, ...args) {
	const project = projectArguments(context);
	const env = variables(context);
	const composed = JSON.parse(await read([...project, '--profile', '*', 'config', '--format', 'json'], { env }));
	const problems = fixedNames(composed, context.projects.infrastructure);
	if (problems.length) {
		throw new DevError(`${context.config.infrastructure} cannot run for several checkouts at once:\n${problems.map((problem) => `  ${problem}`).join('\n')}`);
	}
	const definition = infrastructureDefinition(context, composed, await infrastructureObjects(context.config, context.checkout, 'volume'));
	await ensureNetworks(context, Object.keys(context.config.apps));
	await docker([...project, '-f', '-', ...args], { stdin: serializeResets(serialize(definition)), env });
}

/** --remove-orphans: the tunnel is not in the project's file. The apps' networks are external, so Compose leaves them. */
async function takeDown(context, ...options) {
	await docker([...projectArguments(context), '--profile', '*', 'down', '--remove-orphans', ...options], { env: variables(context) });
	await tidy(context);
}

const INFRA = {
	start: (context) => startEnvironment(context, (placed) => compose(placed, 'up', '-d', '--remove-orphans')),
	stop: (context) => takeDown(context),
	reset: (context) => takeDown(context, '--volumes'),
};

const TUNNEL = {
	start: (context) => startEnvironment(context, async (placed) => {
		const { config, identity } = placed;
		if (!identity) {
			throw new DevError(config.tunnel ? `There is no ${config.tunnel.identity}, which says whose tunnel it is` : 'dev-containers.json has no "tunnel"');
		}
		await compose(placed, 'up', '-d', '--no-deps', 'frpc');
		tunnelled(config, identity).forEach(({ name, domain }) => console.log(`${name}: https://${domain}`));
	}),
	async stop(context) {
		await Promise.all(words(await quiet('ps', '--all', '--quiet', '--filter', `label=com.docker.compose.project=${context.projects.infrastructure}`, '--filter', 'label=com.docker.compose.service=frpc'))
			.map((container) => quiet('rm', '--force', container)));
		await tidy(context);
	},
};

/** A command whose first argument names what to do; `start` without one */
const actions = (command, parts) => (context, action = 'start') => {
	if (!Object.hasOwn(parts, action)) {
		throw new DevError(`${command} has no "${action}". There are: ${Object.keys(parts).join(', ')}`);
	}
	return parts[action](context);
};

export const infraCommands = { infra: actions('infra', INFRA), tunnel: actions('tunnel', TUNNEL) };
