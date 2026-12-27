// Whose tunnel it is and the domain of this checkout in it: `pc.alice.<zone>` for the main checkout, `<worktree>.pc.alice.<zone>`
// for a worktree. The slot is not in it, so a checkout keeps its public addresses whichever ports it gets.

import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

import { localFiles, MAIN } from './checkout.mjs';
import { DevError } from './errors.mjs';
import { slotsOf } from './slots.mjs';

const DNS_LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

/**
 * Why a worktree's name cannot be part of its domain. That of a worktree `api` would be the address of the main checkout's `api`,
 * and with a subdomain `calendar.shop` that of a worktree `shop` would have an address of the main checkout in it.
 */
function worktreeProblems({ apps, services }, worktree) {
	const taken = [...Object.values(apps), ...Object.values(services)].flatMap(({ subdomains }) => subdomains).filter((subdomain) => subdomain.split('.').at(-1) === worktree);
	return [
		...[worktree].filter((name) => !DNS_LABEL.test(name)).map(() => 'it must be a DNS label: a-z, 0-9 and -, at most 63 characters'),
		...taken.map((subdomain) => `the main checkout has its subdomain "${subdomain}" there`),
	];
}

function assertWorktree(config, worktree) {
	const problems = worktreeProblems(config, worktree);
	if (problems.length) {
		throw new DevError([
			`The worktree "${worktree}" cannot have a domain in the tunnel:`, ...problems.map((problem) => `  ${problem}`),
			'The name is the one it was added with, which moving the folder does not change. Remove it and add it again under another name.',
		].join('\n'));
	}
}

/**
 * Read from dev.env. The token is checked and never returned. A worktree starts without this file, so the main checkout's stands
 * in: it is the same developer.
 * @returns {{ file: string, user: string, place: string, base: string, formerBases: string[] } | undefined} undefined without a
 * tunnel or a dev.env. `place` is the checkout and the machine, unique among a developer's. `formerBases` are the domains that a
 * checkout could have in 0.4, where they belonged to the slots: `pc`, `pc-2`, ...
 */
export function readIdentity(root, config, checkout) {
	const { tunnel } = config;
	const file = tunnel && localFiles(root, tunnel.identity)[0];
	if (!file) {
		return undefined;
	}
	const { FRP_GATE_USER: user, DEV_DEVICE: device, FRP_GATE_TOKEN: token } = parseEnv(readFileSync(file, 'utf8'));
	const problems = [
		...Object.entries({ FRP_GATE_USER: user, DEV_DEVICE: device }).filter(([, value]) => !DNS_LABEL.test(value ?? '')).map(([key]) => `${key} must be a lowercase DNS label (a-z, 0-9, -)`),
		...[token].filter((value) => !value).map(() => 'FRP_GATE_TOKEN is empty'),
	];
	if (problems.length) {
		throw new DevError(`${file}:\n${problems.map((problem) => `  ${problem}`).join('\n')}`);
	}
	const worktrees = [checkout].filter((name) => name !== MAIN);
	worktrees.forEach((worktree) => assertWorktree(config, worktree));
	const place = [...worktrees, device].join('.');
	const at = (name) => `${name}.${user}.${tunnel.zone}`;
	return { file, user, place, base: at(place), formerBases: slotsOf(config).map((slot) => at(slot === 1 ? device : `${device}-${slot}`)) };
}
