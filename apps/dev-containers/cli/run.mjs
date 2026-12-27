// `run`: one app in this terminal, from its dependencies to its end.

import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { composeDefinition, serialize } from './compose.mjs';
import { installDependencies } from './dependencies.mjs';
import { docker, ensureNetworks } from './docker.mjs';
import { startEnvironment } from './environment.mjs';
import { DevError } from './errors.mjs';
import { exportBuilds } from './export.mjs';
import { assertExportTarget } from './export-files.mjs';
import { forwardChanges } from './forward-changes.mjs';
import { sourcePaths } from './workspace.mjs';

function assertScript(root, app, script) {
	const file = join(root, app.cwd, 'package.json');
	if (!existsSync(file) || !JSON.parse(readFileSync(file, 'utf8')).scripts?.[script]) {
		throw new DevError(`${app.cwd}/package.json has no script "${script}", which starts ${app.name}`);
	}
}

/** Attaches this terminal to the container's (output, keys, Ctrl+C) until its script ends */
function attach(container) {
	const interactive = process.stdin.isTTY && process.stdout.isTTY;
	const child = spawn('docker', ['start', '--attach', ...(interactive ? ['--interactive'] : []), container], { stdio: 'inherit' });
	return new Promise((resolve) => child.once('exit', (code) => resolve(code ?? 1)));
}

/** Starts the app's containers and stays until its script ended; the exit code of the script becomes this process's */
async function follow(context, app, script) {
	const { root, config, packages, projects } = context;
	const container = (part) => `${projects.apps}-${app.name}-${part}-1`;
	await ensureNetworks(context, [app.name]);
	const dependencies = await installDependencies(context);
	// The checkout's other apps are in the same project, not in this definition: compose must neither delete them nor
	// suggest it (`compose create` ignores this and warns, hence `up --no-start`)
	const compose = (...args) => docker(['compose', '--project-name', projects.apps, '--project-directory', root, '-f', '-', ...args], {
		stdin: serialize(composeDefinition(context, app, script, dependencies)),
		env: { COMPOSE_IGNORE_ORPHANS: 'true', COMPOSE_REMOVE_ORPHANS: 'false' },
	});
	// Containers that are there are kept: `up` starts them, and recreates only what a changed image or configuration calls for
	await compose('up', '--detach', '--wait', `${app.name}-net`, `${app.name}-source`).catch(async (error) => {
		// Compose only says that a container ended, not why
		await docker(['logs', '--tail', '5', container('source')]).catch(() => {});
		throw error;
	});
	await compose('up', '--no-start', '--no-build', `${app.name}-app`);

	const stopForwarding = forwardChanges(root, sourcePaths(root, app, packages, config.shared), container('source'));
	const stopExporting = exportBuilds(context, app);
	const code = await attach(container('app'));
	stopForwarding();
	await stopExporting(code === 0);
	// 130 and 143: ended by Ctrl+C or a stop, not a failure
	process.exitCode = [130, 143].includes(code) ? 0 : code;
}

/** @param stop stops the app's containers */
export async function runApp(context, app, requestedScript, stop) {
	const script = requestedScript ?? app.script;
	assertScript(context.root, app, script);
	if (app.export) {
		assertExportTarget(context.root, app.export.to);
	}
	await startEnvironment(context, async (placed) => {
		// Ctrl+C reaches docker too, which passes it on to the container it runs; this process stays to clean up
		let interrupted = false;
		['SIGINT', 'SIGTERM', 'SIGHUP'].forEach((signal) => process.on(signal, () => { interrupted = true; }));
		try {
			await follow(placed, placed.config.apps[app.name], script);
		} catch (error) {
			if (!interrupted) {
				throw error;
			}
		} finally {
			await stop();
		}
	});
}
