// The commands that look at what runs: `status` and `logs`. Neither starts or changes anything.

import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

import { addressesOf } from './addresses.mjs';
import { logOf, quiet } from './docker.mjs';
import { composeNames, containersOf, currentEnvironment, runningContainer } from './environment.mjs';
import { objectsOf } from './environments.mjs';
import { DevError } from './errors.mjs';
import { readFrpcLog } from './frpc-log.mjs';
import { addressLines, appLines, report, requestLines, serviceLines, tunnelLines } from './status.mjs';

const TUNNEL = 'frpc';
/** The first request for a public name waits for its certificate */
const REQUEST_TIMEOUT_MS = 20_000;

/** One request: the HTTP status, or why there is none */
const ask = async ({ url, check }) => fetch(new URL(check, url), { redirect: 'manual', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }).then(
	async (response) => {
		await response.body?.cancel();
		return { status: response.status };
	},
	(error) => ({ error: error.name === 'TimeoutError' ? `no answer in ${REQUEST_TIMEOUT_MS / 1000} seconds` : error.cause?.code ?? error.cause?.message ?? error.message }),
);

/** The tunnel's section: its container, and the log since the last login attempt */
async function tunnelSection(placed, containers, addresses) {
	const proxies = addresses.map(({ proxy }) => proxy).filter(Boolean);
	const [container] = containersOf(placed, containers, TUNNEL);
	const log = container?.running ? readFrpcLog(await logOf(container.id), proxies) : undefined;
	return ['Tunnel, since its last login attempt', tunnelLines(placed.config.tunnel, proxies, container, log)];
}

/** When the app's or service's container started, by Docker's clock; nothing while none runs */
async function startOf(context, name) {
	const container = runningContainer(context, await objectsOf(context.config, 'container'), name);
	return container && await quiet('inspect', '--format', '{{.State.StartedAt}}', container.id);
}

/** Waits for a start after `last`: a container that is about to end still counts as running */
async function nextStart(context, name, last) {
	const started = await startOf(context, name);
	return started && started !== last ? started : delay(1000).then(() => nextStart(context, name, last));
}

/**
 * Shows the logs, and goes on with those of the next container. Compose does that by itself while one replaces the other, but ends
 * when the only one stops or is deleted, as an app's at the end of `run`.
 * @returns {Promise<number>} the exit code
 */
async function followLogs(context, name, options) {
	const [project, service] = composeNames(context, name);
	const once = options.some((option) => /^(--follow=(false|0)|--help)$/.test(option));
	const show = async (...since) => {
		const start = await startOf(context, name);
		// The later of two --follow counts
		const child = spawn('docker', ['compose', '--project-name', project, 'logs', '--follow', '--no-log-prefix', ...options, ...since, service], { stdio: 'inherit' });
		// A SIGTERM reaches only this process, Ctrl+C docker too
		const end = () => { child.kill(); process.exit(0); };
		process.on('SIGTERM', end).on('SIGINT', end);
		const code = await new Promise((resolve) => child.once('exit', (exit) => resolve(exit ?? 1)));
		process.off('SIGTERM', end).off('SIGINT', end);
		if (code || once) {
			return code;
		}
		console.error(`${name} stopped. Waiting for its next start (Ctrl+C ends this)`);
		return show('--since', await nextStart(context, name, start));
	};
	return show();
}

export const observeCommands = {
	async status(context, ...wanted) {
		const unknown = wanted.filter((name) => !Object.hasOwn(context.config.apps, name));
		if (unknown.length) {
			throw new DevError(`Unknown app "${unknown.join('", "')}". Apps with development containers: ${Object.keys(context.config.apps).join(', ')}`);
		}
		const { placed, containers } = await currentEnvironment(context);
		const { config, checkout, identity, projects } = placed;
		const addresses = addressesOf(config, identity);
		const runs = (name) => Boolean(runningContainer(placed, containers, name));
		const asked = addresses.filter(({ check }) => check);
		const infrastructure = containers.filter(({ composeProject, service }) => composeProject === projects.infrastructure && service !== TUNNEL);
		const [tunnel, results] = await Promise.all([
			config.tunnel && tunnelSection(placed, containers, addresses),
			Promise.all(asked.filter(({ target }) => runs(target)).map(async (address) => ({ address, answer: await ask(address) }))),
		]);
		const { text, failed } = report([
			[`${config.name}, checkout ${checkout}, slot ${config.slot}`, addressLines(config, addresses)],
			['Apps', appLines(Object.keys(config.apps).map((name) => ({ name, container: runningContainer(placed, containers, name) })), wanted)],
			...(config.infrastructure ? [['Infrastructure', serviceLines(Object.keys(config.services), infrastructure)]] : []),
			...(tunnel ? [tunnel] : []),
			['Requests', requestLines(results, asked.filter(({ target }) => !runs(target)).map(({ name }) => name))],
		].filter(([, lines]) => lines.length));
		console.log(text);
		process.exitCode = Number(failed);
	},

	async logs(context, name, ...options) {
		if (!name) {
			throw new DevError(`logs <service> [options]: a service, an app or "${TUNNEL}", then options of "docker compose logs"`);
		}
		if (!containersOf(context, await objectsOf(context.config, 'container'), name).length) {
			throw new DevError(`${name} has no container in this checkout's environment. "infra" starts the services, "tunnel" ${TUNNEL}, "run" an app.`);
		}
		process.exitCode = await followLogs(context, name, options);
	},
};
