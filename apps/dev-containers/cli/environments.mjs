// The environments of a project, as Docker has them: what each checkout runs and what it left. There is no other record.

import { existsSync } from 'node:fs';

import { composeProjects, MAIN } from './checkout.mjs';
import { LABELS, read } from './docker.mjs';

const COMPOSE_PROJECT = 'com.docker.compose.project';
const COMPOSE_SERVICE = 'com.docker.compose.service';
const LIST = { container: ['ps', '--all', '--no-trunc'], volume: ['volume', 'ls'], network: ['network', 'ls', '--no-trunc'] };
const ID = { container: '.ID', volume: '.Name', network: '.ID' };
const NAME = { container: '.Names', volume: '.Name', network: '.Name' };
const STATE = { container: '.State', volume: '.Name', network: '.Name' };
const STATUS = { container: '.Status', volume: '.Name', network: '.Name' };
const HOLDING = new Set(['running', 'paused', 'restarting']);

/** The part of the container that remembers a checkout's last slot; it is never started */
export const RECORD = 'slot';

/** Objects of a kind with a label: their id, name, state, what Docker says of it in words, and labels */
async function labelled(kind, label, value) {
	const format = [...[ID, NAME, STATE, STATUS].map((fields) => `{{${fields[kind]}}}`), ...[COMPOSE_PROJECT, COMPOSE_SERVICE, ...Object.values(LABELS)].map((name) => `{{.Label "${name}"}}`)].join('\t');
	const output = await read([...LIST[kind], '--filter', `label=${label}=${value}`, '--format', format]);
	return output.split(/\r?\n/).filter(Boolean).map((line) => {
		const [id, name, state, status, composeProject, service, ...labels] = line.split('\t');
		return { kind, id, name, state, status, composeProject, service, ...Object.fromEntries(Object.keys(LABELS).map((key, index) => [key, labels[index]])) };
	});
}

/**
 * What the checkouts of a project have of a kind. What 0.3 made is there too, without a slot: it always had the addresses of
 * slot 1, and its infrastructure is the main checkout's now. Its containers have no `environment`.
 */
export async function objectsOf({ name }, kind) {
	const found = (await Promise.all([labelled(kind, LABELS.environment, name), labelled(kind, LABELS.project, name), labelled(kind, COMPOSE_PROJECT, name)])).flat();
	return [...new Map(found.map((item) => [item.id, item])).values()]
		// A Compose project of another project can have this one's name: shop's worktree "admin", for a project "shop-admin"
		.filter(({ environment, project }) => [environment || project || name].includes(name))
		.map((item) => ({ ...item, checkout: item.checkout || (item.composeProject === name ? MAIN : ''), slot: Number(item.slot || 1), running: HOLDING.has(item.state) }))
		.filter(({ checkout }) => checkout);
}

/** What a checkout's infrastructure has of a kind, by its Compose project: its networks have no other label */
export const infrastructureObjects = ({ name }, checkout, kind) => labelled(kind, COMPOSE_PROJECT, composeProjects(name, checkout).infrastructure);

/** The slot a checkout had last, from its containers */
export const lastSlot = (containers, checkout) => containers.filter((container) => container.checkout === checkout)
	.toSorted((a, b) => Number(b.part === RECORD) - Number(a.part === RECORD))[0]?.slot;

/**
 * The environments of all checkouts
 * @param existing the names of the repository's checkouts (checkout.mjs)
 * @returns {{ checkout: string, path?: string, state: 'here' | 'gone' | 'unknown', slot?: number, containers: object[], volumes: object[] }[]}
 * `slot` only while it is held. A folder is gone if it does not exist and git has no worktree of that name either, which could have moved.
 */
export async function readEnvironments(config, existing) {
	const [containers, volumes] = await Promise.all([objectsOf(config, 'container'), objectsOf(config, 'volume')]);
	return [...new Set([...containers, ...volumes].map(({ checkout }) => checkout))].sort().map((checkout) => {
		const [its, data] = [containers, volumes].map((items) => items.filter((item) => item.checkout === checkout));
		const path = [...its.toSorted((a, b) => Number(b.part === RECORD) - Number(a.part === RECORD)), ...data].map((item) => item.path).find(Boolean);
		const state = existing.has(checkout) || (path && existsSync(path)) ? 'here' : path ? 'gone' : 'unknown';
		return { checkout, path, state, slot: its.find(({ running }) => running)?.slot, containers: its, volumes: data };
	});
}
