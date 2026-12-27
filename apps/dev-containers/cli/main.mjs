// The CLI of the development containers (README.md). It comes out of the image that also holds the containers' scripts,
// and a project's bootstrap file runs it on the host. Only Node built-ins: nothing from npm runs here.

import { checkoutName, composeProjects } from './checkout.mjs';
import { commands } from './commands.mjs';
import { readConfig } from './config.mjs';
import { DevError } from './errors.mjs';
import { readPackages } from './workspace.mjs';

const USAGE = `Commands:
  run <app> [script]   one app in the foreground; Ctrl+C stops it
  env                  write the .env files from their templates
  infra [stop|reset]   start the infrastructure (databases and the like), stop it, or delete it with its data
  tunnel [stop]        make the apps and services with a subdomain public, or stop that
  stop [app...]        stop this checkout's app containers
  recreate [app...]    delete them with their source copy and caches; the next run makes them again
  status [app...]      check the containers, the tunnel and every address; fails when something is wrong, or a named app
                       does not run
  logs <service> [options]
                       follow the log of a service, an app or the tunnel ("frpc"), also when it starts again
  info                 this checkout's environment as JSON: slot, addresses, Compose projects
  exec <service> <command...>
                       run a command in the container of a service, or of an app
  list                 the environments of all checkouts, and who has which slot
  prune [checkout...]  show what worktrees that no longer exist left behind; "prune --delete" deletes it
  clean                delete dependency volumes and images that no container uses any more`;

/** @param {{ image: string, root: string, args: string[] }} options the image this CLI came from, and the checkout */
export async function main({ image, root, args: [command, ...args] }) {
	try {
		if (!Object.hasOwn(commands, command ?? '')) {
			throw new DevError(`${command ? `Unknown command "${command}". ` : ''}${USAGE}`);
		}
		const packages = readPackages(root);
		const config = readConfig(root, packages);
		const checkout = checkoutName(root);
		await commands[command]({ image, root, packages, config, checkout, projects: composeProjects(config.name, checkout) }, ...args);
	} catch (error) {
		if (!(error instanceof DevError)) {
			throw error;
		}
		console.error(error.message);
		process.exitCode = 1;
	}
}
