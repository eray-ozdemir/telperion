// What the integration tests share: running commands, waiting, and trying a connection.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

export const image = process.env.DEV_CONTAINERS_IMAGE;
assert.ok(image, 'DEV_CONTAINERS_IMAGE must name the image to test');

/** Runs a command to its end: its output, or a rejection */
export const exec = (command, args, options) => new Promise((resolve, reject) => {
	execFile(command, args, { timeout: 90_000, ...options }, (error, stdout, stderr) => error ? reject(new Error(`${error.message}\n${stdout}${stderr}`)) : resolve(stdout.trim()));
});
export const docker = (...args) => exec('docker', args);

export async function until(what, check, seconds = 60) {
	const end = Date.now() + seconds * 1000;
	let last;
	while (Date.now() < end) {
		try {
			if (await check()) {
				return;
			}
		} catch (error) {
			last = error;
		}
		await delay(200);
	}
	throw new Error(`Timed out: ${what}${last ? ` (${last.message})` : ''}`);
}

/** Opens a connection from a container: "open", or why not */
export const CONNECT = `const [host, port] = process.argv.slice(1);
const socket = require('net').connect({ host, port, timeout: 3000 });
const end = (text) => { console.log(text); process.exit(); };
socket.on('connect', () => end('open')).on('timeout', () => end('timeout')).on('error', (error) => end(error.code));`;

/** Deletes what a fixture project made: by its labels, and the Compose projects of its infrastructure */
export async function removeAll(name, infrastructures = []) {
	const labels = [`dev.telperion.environment=${name}`, `dev.telperion.project=${name}`, ...[name, ...infrastructures].map((project) => `com.docker.compose.project=${project}`)];
	for (const [list, remove] of [[['ps', '--all'], ['rm', '--force', '--volumes']], [['volume', 'ls'], ['volume', 'rm']], [['network', 'ls'], ['network', 'rm']]]) {
		const found = await Promise.all(labels.map((label) => docker(...list, '--quiet', '--filter', `label=${label}`)));
		const ids = [...new Set(found.flatMap((text) => text.split('\n')).filter(Boolean))];
		await (ids.length && docker(...remove, ...ids));
	}
	await docker('volume', 'rm', `${name}-pnpm-store`).catch(() => {});
}
