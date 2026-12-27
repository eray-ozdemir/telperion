// Address slots: a checkout that runs has one of a few sets of host ports and tunnel names, so several run side by side.
// Which one is a number of the config (`slot`), and everything with an address is derived from it; slot 1 adds nothing.

import { MAIN } from './checkout.mjs';
import { DevError } from './errors.mjs';

/** Between the host ports of one slot and the next */
export const SLOT_STEP = 10_000;
export const MAX_PORT = 65_535;

export const slotsOf = ({ slots }) => Array.from({ length: slots }, (_, index) => index + 1);

const portsAt = (offset) => (item) => ({
	...item,
	...Object.fromEntries(['ports', 'debugPorts'].filter((key) => item[key]).map((key) => [key, item[key].map(({ host, container }) => ({ host: host + offset, container }))])),
});
const mapValues = (object, change) => Object.fromEntries(Object.entries(object).map(([key, value]) => [key, change(value)]));

/** The config with the host ports of a slot, from that of any slot */
export function atSlot(config, slot) {
	const change = portsAt((slot - config.slot) * SLOT_STEP);
	return { ...config, slot, apps: mapValues(config.apps, change), services: mapValues(config.services, change) };
}

/** A developer's device as the tunnel knows it: `pc`, `pc-2`, ... */
export const deviceAt = (device, slot) => [device, ...[slot].filter((number) => number > 1)].join('-');

const describeHolder = ({ slot, checkout, path }) => `  slot ${slot}: ${checkout}${path ? ` (${path})` : ''}`;

/**
 * The slot of a checkout: the one it holds, else its last one if that is free, else the first free one. Worktrees come to slot 1
 * last: it has the addresses of 0.3, and those that people know.
 * @param holders {{ checkout: string, path?: string, slot: number }[]} what runs now, of all checkouts of the project
 * @param last the slot the checkout had before, if any
 * @returns {number | undefined} undefined when all are taken
 */
export function freeSlot(config, checkout, holders, last) {
	const own = holders.find((holder) => holder.checkout === checkout)?.slot;
	const taken = new Set(holders.map(({ slot }) => slot));
	const [first, ...others] = slotsOf(config);
	const all = checkout === MAIN ? [first, ...others] : [...others, first];
	return own ?? [last, ...all].find((slot) => all.includes(slot) && !taken.has(slot));
}

/** As `freeSlot`, or an error that names who has the slots */
export function chooseSlot(config, checkout, holders, last) {
	const slot = freeSlot(config, checkout, holders, last);
	if (!slot) {
		const lines = [...new Set(holders.toSorted((a, b) => a.slot - b.slot).map(describeHolder))];
		throw new DevError([
			`All ${config.slots} address slots of ${config.name} are taken:`, ...lines,
			'Stop one of these: "stop" and "infra stop" in its folder. If its folder is gone, "prune" shows what is left of it.',
		].join('\n'));
	}
	return slot;
}

/** Only a checkout with 0.3 comes into a slot that another has: it knows no slots, and always has the addresses of slot 1 */
export function assertAlone(config, checkout, slot, holders) {
	const others = holders.filter((holder) => holder.slot === slot && holder.checkout !== checkout);
	if (others.length) {
		const lines = [...new Set(others.map(({ checkout: name, path, app, service }) => `  ${name}${path ? ` (${path})` : ''}: ${app || service}`))];
		throw new DevError([
			`This checkout has slot ${slot} of ${config.name}, and so has another one, which dev-containers 0.3 started:`, ...lines,
			'Stop that there, or "stop" and "infra stop" here: the next start then takes another slot.',
		].join('\n'));
	}
}
