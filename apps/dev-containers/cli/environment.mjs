// Starting something of a checkout's environment: with its slot, and .env files that have the addresses of that slot.

import { refreshEnvFiles } from './env-refresh.mjs';
import { withSlot } from './slot-lease.mjs';

/** @param action gets the context at the slot: `config` with its ports, and `identity` for the tunnel */
export const startEnvironment = (context, action) => withSlot(context, async (placed) => {
	const { root, config } = placed;
	refreshEnvFiles(root, config).forEach(({ path, changed, foreign }) => {
		if (changed) {
			console.log(`${path} has the addresses of slot ${config.slot} now`);
		}
		if (foreign.length) {
			console.warn(`${path}: not the address in the template, kept: ${foreign.join(', ')}. "env" writes the template's.`);
		}
	});
	return action(placed);
});
