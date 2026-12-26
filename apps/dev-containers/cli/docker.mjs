import { execFile, spawn } from 'node:child_process';

import { DevError } from './errors.mjs';

/** Runs docker without showing anything: its output, or `null` when it failed */
export const quiet = (...args) => new Promise((resolve) => {
	execFile('docker', args, { maxBuffer: 64 * 1024 * 1024 }, (error, stdout) => resolve(error ? null : stdout.trim()));
});

export const words = (text) => (text ?? '').split(/\s+/).filter(Boolean);

/** Runs docker to its end, showing its output; `stdin` is what the command reads */
export function docker(args, { stdin = '', env } = {}) {
	const child = spawn('docker', args, { env: { ...process.env, ...env }, stdio: ['pipe', 'inherit', 'inherit'] });
	child.stdin.on('error', () => {});
	child.stdin.end(stdin);
	return new Promise((resolve, reject) => {
		child.once('error', (error) => reject(new DevError(`Could not run docker: ${error.message}`)));
		child.once('exit', (code) => code === 0 ? resolve() : reject(new DevError(`docker ${args[0]} failed, see above`)));
	});
}

/** Runs docker for its output, or fails with its errors */
export const read = (args, { env } = {}) => new Promise((resolve, reject) => {
	execFile('docker', args, { env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) =>
		error ? reject(new DevError(`docker ${args[0]} failed: ${stderr.trim() || error.message}`)) : resolve(stdout));
});

/** What every container of a project carries (`docker ps --filter label=...`) */
export const LABELS = { project: 'dev.telperion.project', checkout: 'dev.telperion.checkout', path: 'dev.telperion.checkout-path', slot: 'dev.telperion.slot', app: 'dev.telperion.app', part: 'dev.telperion.part' };

/** What belongs to a checkout, whichever slot it has */
export const checkoutLabels = ({ root, config, checkout }) => ({ [LABELS.project]: config.name, [LABELS.checkout]: checkout, [LABELS.path]: root });

/** A container that holds the checkout's slot while it runs */
export const environmentLabels = (context, part) => ({ ...checkoutLabels(context), [LABELS.slot]: String(context.config.slot), [LABELS.part]: part });

/** A container of an app */
export const labelsOf = (context, app, part) => ({ ...environmentLabels(context, part), [LABELS.app]: app.name });

export const labelOptions = (labels) => Object.entries(labels).flatMap(([key, value]) => ['--label', `${key}=${value}`]);

export const labelFilters = (labels) => Object.entries(labels).flatMap(([key, value]) => ['--filter', `label=${LABELS[key]}=${value}`]);

/** The options of a container that runs once, next to an app: nothing but what is added to them */
export const CONFINED_RUN = ['run', '--rm', '--interactive', '--init', '--read-only', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges:true', '--user', 'node', '--pull', 'never'];

/** Makes a volume or network that outlives the containers, unless it exists; another start may be making the same one */
export const ensure = async (kind, name, labels) => await quiet(kind, 'inspect', name)
	?? await read([kind, 'create', ...labelOptions(labels), name]).catch(async (error) => await quiet(kind, 'inspect', name) ?? Promise.reject(error));

/** An app's network, which the services it uses join. It is one checkout's, so nothing of another is ever on it. */
export const appNetwork = ({ projects }, app) => `${projects.apps}-app-${app}`;

export const ensureNetworks = (context, apps) => Promise.all(apps.map((app) => ensure('network', appNetwork(context, app), checkoutLabels(context))));
