// Keeps the addresses of the .env files true when a checkout gets another slot, or with this version another domain, without
// running `env` again.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

import { fillIn, hasPlaceholder, placeholdersOf } from './addresses.mjs';
import { envFileOf, readTemplate } from './env-files.mjs';
import { atSlot, slotsOf } from './slots.mjs';

/**
 * Brings the addresses in the .env files up to date with the config's slot. A line changes only if it is what `env` writes for
 * another slot, for localhost instead of the tunnel, or for a domain of 0.4, which is also the main checkout's: a worktree's file
 * may be a copy of that one's. Everything else in the files stays.
 * @param identity of the config's checkout, undefined for none
 * @returns {{ path: string, changed: boolean, foreign: string[] }[]} the files; `foreign` are keys whose template has an address,
 * but which hold something else, so somebody changed them or the template
 */
export function refreshEnvFiles(root, config, identity) {
	const placeholders = placeholdersOf(config, identity);
	const identities = [undefined, ...[identity].filter(Boolean).flatMap((own) => [own.base, ...own.formerBases].map((base) => ({ ...own, base })))];
	const others = slotsOf(config).map((slot) => atSlot(config, slot))
		.flatMap((placed) => identities.map((other) => placeholdersOf(placed, other)));
	return config.envTemplates.map((template) => ({ template, path: envFileOf(template) })).filter(({ path }) => existsSync(join(root, path))).map(({ template, path }) => {
		const addresses = readTemplate(root, template).filter(({ line, key, blank }) => key && !blank && hasPlaceholder(line));
		const current = new Map(addresses.flatMap(({ line }) => others.map((other) => [fillIn(line, other), fillIn(line, placeholders)])));
		const before = readFileSync(join(root, path), 'utf8').split(/\r?\n/);
		const lines = before.map((line) => current.get(line) ?? line);
		const text = lines.join('\n');
		const changed = lines.some((line, index) => line !== before[index]);
		if (changed) {
			writeFileSync(join(root, path), text);
		}
		const [found, keys] = [new Set(lines), new Set(Object.keys(parseEnv(text)))];
		return { path, changed, foreign: addresses.filter(({ line, key }) => keys.has(key) && !found.has(fillIn(line, placeholders))).map(({ key }) => key) };
	});
}
