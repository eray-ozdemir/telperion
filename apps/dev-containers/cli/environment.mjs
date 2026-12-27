// A checkout's environment: starting something of it, with its slot and .env files that have the addresses of that slot, and
// what there is of it now.

import { refreshEnvFiles } from './env-refresh.mjs';
import { lastSlot, objectsOf } from './environments.mjs';
import { DevError } from './errors.mjs';
import { placedAt, withSlot } from './slot-lease.mjs';
import { freeSlot } from './slots.mjs';

/** @param action gets the context at the slot: `config` with its ports, and `identity` for the tunnel */
export const startEnvironment = (context, action) => withSlot(context, async (placed) => {
	const { root, config, identity } = placed;
	refreshEnvFiles(root, config, identity).forEach(({ path, changed, foreign }) => {
		if (changed) {
			console.log(`${path} has the addresses of now: slot ${config.slot}, ${identity ? `https://${identity.base}` : 'localhost'}`);
		}
		if (foreign.length) {
			console.warn(`${path}: not the address in the template, kept: ${foreign.join(', ')}. "env" writes the template's.`);
		}
	});
	return action(placed);
});

/**
 * The environment as it is, without taking a slot: the context at the slot the checkout holds, or at its last one while that is free
 * @returns {Promise<{ placed: object, containers: object[] }>} with the containers of all checkouts
 */
export async function currentEnvironment(context) {
	const containers = await objectsOf(context.config, 'container');
	const holders = containers.filter(({ running }) => running);
	const last = lastSlot(containers, context.checkout);
	const slot = last && freeSlot(context.config, context.checkout, holders, last);
	// The addresses of a slot that another checkout has by now would lead to that one
	if (!slot || (slot !== last && !holders.some(({ checkout }) => checkout === context.checkout))) {
		throw new DevError('This checkout has no slot now. It gets one from "infra", "run", "tunnel" or "env".');
	}
	return { placed: placedAt(context, slot), containers };
}

/** The Compose project and service of an app's or service's container */
export const composeNames = ({ config, projects }, name) => Object.hasOwn(config.apps, name) ? [projects.apps, `${name}-app`] : [projects.infrastructure, name];

/** The containers of an app or service of this checkout, running or not */
export const containersOf = (context, containers, name) => {
	const [composeProject, service] = composeNames(context, name);
	return containers.filter((container) => container.composeProject === composeProject && container.service === service);
};

export const runningContainer = (context, containers, name) => containersOf(context, containers, name).find(({ running }) => running);
