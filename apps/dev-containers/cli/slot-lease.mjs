// Who has which slot is what Docker runs: a container with a slot's label holds it for its checkout. Between choosing a slot
// and the first such container of an app or a service, a container of the CLI's own holds it (the lease).
//
// Choosing happens under a lock, a container with a fixed name: Docker gives a name only once. Lock and lease read from
// this process, so they end and are removed when it ends, however that happens.

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

import { isSameFolder } from './checkout.mjs';
import { CONFINED_RUN, environmentLabels, labelOptions, LABELS, quiet, read } from './docker.mjs';
import { lastSlot, objectsOf, RECORD } from './environments.mjs';
import { DevError } from './errors.mjs';
import { readIdentity } from './identity.mjs';
import { assertAlone, atSlot, chooseSlot } from './slots.mjs';

const LOCK_SECONDS = 60;

/**
 * Runs a container for as long as this process wants it
 * @returns a function that ends it, or undefined when another container has its name
 */
function hold(image, options) {
	const child = spawn('docker', [...CONFINED_RUN, '--network', 'none', '--memory', '32m', ...options, image, 'sh', '-c', 'echo held; exec cat'], { stdio: 'pipe' });
	const errors = [];
	child.stdin.on('error', () => {});
	child.stderr.on('data', (chunk) => errors.push(chunk));
	return new Promise((resolve, reject) => {
		const ended = new Promise((done) => child.once('close', done));
		child.once('error', (error) => reject(new DevError(`Could not run docker: ${error.message}`)));
		child.stdout.once('data', () => resolve(() => {
			child.stdin.end();
			return ended;
		}));
		ended.then(() => {
			const message = Buffer.concat(errors).toString().trim();
			return /name .* is already in use/i.test(message) ? resolve(undefined) : reject(new DevError(`docker run failed: ${message}`));
		});
	});
}

async function lock({ image, config }, end = Date.now() + LOCK_SECONDS * 1000) {
	const name = `${config.name}-slot-lock`;
	const release = await hold(image, ['--name', name, '--label', `${LABELS.environment}=${config.name}`]);
	if (release) {
		return release;
	}
	if (Date.now() > end) {
		throw new DevError(`Another checkout of ${config.name} has been choosing a slot for ${LOCK_SECONDS} seconds. If none is starting, remove the container ${name}.`);
	}
	await delay(200);
	return lock({ image, config }, end);
}

/** One at a time among all checkouts of the project */
async function locked(context, action) {
	const release = await lock(context);
	try {
		return await action();
	} finally {
		await release();
	}
}

/** Two folders with one name would be one environment: a second clone of the repository, say */
function assertOwnName({ root, checkout }, containers) {
	const other = containers.find((container) => container.checkout === checkout && container.path && container.path !== root && existsSync(container.path) && !isSameFolder(container.path, root));
	if (other) {
		throw new DevError(`The containers of ${other.path} have the name "${checkout}" too, so this folder would share its data. Use a git worktree of one repository instead of a second clone.`);
	}
}

/** Remembers the slot for the next start, in a container that is never started; made anew each time, so it keeps no old image */
async function remember(context, containers) {
	const { image, checkout, projects } = context;
	const record = containers.find((container) => container.checkout === checkout && container.part === RECORD);
	if (record) {
		await quiet('rm', record.id);
	}
	await read(['create', '--name', `${projects.apps}-${RECORD}`, '--network', 'none', '--pull', 'never', ...labelOptions(environmentLabels(context, RECORD)), image, 'true']);
}

/** The context at a slot: its ports in the config, and whose tunnel it is */
export function placedAt(context, slot) {
	const config = atSlot(context.config, slot);
	return { ...context, config, identity: readIdentity(context.root, config, context.checkout) };
}

const take = (context) => locked(context, async () => {
	const containers = await objectsOf(context.config, 'container');
	assertOwnName(context, containers);
	const holders = containers.filter(({ running }) => running);
	const slot = chooseSlot(context.config, context.checkout, holders, lastSlot(containers, context.checkout));
	assertAlone(context.config, context.checkout, slot, holders);
	const placed = placedAt(context, slot);
	await remember(placed, containers);
	return { placed, release: await hold(context.image, labelOptions(environmentLabels(placed, 'lease'))) };
});

/**
 * Takes away the networks of a checkout's apps while nothing of it runs, with the `net` containers on them: Docker has a limited
 * number of networks. The next start makes both again. Stopped infrastructure containers keep the networks they are on.
 */
export async function tidy(context) {
	await locked(context, async () => {
		const containers = (await objectsOf(context.config, 'container')).filter(({ checkout }) => checkout === context.checkout);
		if (containers.some(({ running }) => running)) {
			return;
		}
		if (containers.some(({ app, part }) => !app && part !== RECORD)) {
			return;
		}
		const networks = (await objectsOf(context.config, 'network')).filter(({ checkout, path }) => checkout === context.checkout && path);
		await Promise.all(containers.filter(({ part }) => part === 'net').map(({ id }) => quiet('rm', id)));
		await Promise.all(networks.map(({ id }) => quiet('network', 'rm', id)));
	});
}

/** Runs an action with the checkout's slot, which stays the checkout's until the action ended and nothing of it runs any more */
export async function withSlot(context, action) {
	const { placed, release } = await take(context);
	try {
		return await action(placed);
	} finally {
		await release();
		await tidy(context);
	}
}
