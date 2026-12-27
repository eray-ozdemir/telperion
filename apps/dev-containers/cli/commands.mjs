import { placeholdersOf } from './addresses.mjs';
import { docker, LABELS, quiet, words } from './docker.mjs';
import { writeEnvFiles } from './env-files.mjs';
import { environmentCommands } from './environment-commands.mjs';
import { objectsOf } from './environments.mjs';
import { DevError } from './errors.mjs';
import { infraCommands } from './infra-commands.mjs';
import { observeCommands } from './observe-commands.mjs';
import { runApp } from './run.mjs';
import { tidy, withSlot } from './slot-lease.mjs';

function appOf(config, name) {
	if (!Object.hasOwn(config.apps, name ?? '')) {
		throw new DevError(`Unknown app "${name ?? ''}". Apps with development containers: ${Object.keys(config.apps).join(', ')}`);
	}
	return config.apps[name];
}

/**
 * What the named apps of this checkout have of a kind, or all its apps; found by label, so also that of an app that left the config.
 * The infrastructure has no app label: its containers and data are never among it.
 */
const ofApps = async ({ config, checkout }, names, kind, isWanted = () => true) => (await objectsOf(config, kind))
	.filter((item) => item.checkout === checkout && (names.length ? names.includes(item.app) : item.app) && isWanted(item)).map(({ id }) => id);

async function stopApps(context, names) {
	const containers = await ofApps(context, names, 'container', ({ running }) => running);
	if (containers.length) {
		await quiet('stop', ...containers);
	}
}

export const commands = {
	async run(context, name, script) {
		const app = appOf(context.config, name);
		await runApp(context, app, script, () => stopApps(context, [name]));
	},

	...infraCommands,
	...environmentCommands,
	...observeCommands,

	async env(context) {
		if (!context.config.envTemplates.length) {
			throw new DevError('dev-containers.json names no "envTemplates"');
		}
		await withSlot(context, async ({ root, config, identity }) => {
			console.log(`Addresses: slot ${config.slot}, ${identity ? `https://${identity.base}` : 'localhost'}`);
			writeEnvFiles(root, config.envTemplates, placeholdersOf(config, identity)).forEach(({ path, unset, kept }) => {
				console.log(`Wrote ${path}`);
				[['still to fill in', unset], ['kept, though not in the template', kept]].filter(([, keys]) => keys.length)
					.forEach(([what, keys]) => console.log(`  ${what}: ${keys.join(', ')}`));
			});
		});
	},

	async stop(context, ...names) {
		names.forEach((name) => appOf(context.config, name));
		await stopApps(context, names);
		await tidy(context);
	},

	async recreate(context, ...names) {
		names.forEach((name) => appOf(context.config, name));
		const containers = await ofApps(context, names, 'container');
		if (containers.length) {
			await docker(['rm', '--force', ...containers]);
		}
		const volumes = await ofApps(context, names, 'volume');
		if (volumes.length) {
			await docker(['volume', 'rm', ...volumes]);
		}
		console.log('Deleted. The next run makes them again.');
	},

	async clean({ image, config }) {
		// The apps' networks of 0.3, which had one for all checkouts
		const networks = (await quiet('network', 'ls', '--filter', `name=^${config.name}-app-`, '--filter', 'dangling=true', '--format', `{{.Label "${LABELS.checkout}"}}/{{.Name}}`) ?? '')
			.split(/\r?\n/).filter((line) => line.startsWith('/')).map((line) => line.slice(1));
		// docker refuses to remove what a container (running or stopped) still uses, so other checkouts keep theirs
		const volumes = words(await quiet('volume', 'ls', '--quiet', '--filter', 'dangling=true', '--filter', `name=^${config.name}-dependencies-`));
		const current = await quiet('image', 'inspect', '--format', '{{.Id}}', image);
		const images = [...new Set(words(await quiet('image', 'ls', '--quiet', '--no-trunc', '--filter', 'label=dev.telperion.tool=dev-containers')))].filter((id) => id !== current);
		const removed = await Promise.all([...networks.map((name) => ['network', 'rm', name]), ...volumes.map((name) => ['volume', 'rm', name]), ...images.map((id) => ['image', 'rm', id])]
			.map(async (args) => await quiet(...args) !== null && args.at(-1)));
		console.log(`Removed: ${removed.filter(Boolean).join(', ') || 'nothing'}`);
	},
};
