// The checkouts of a repository: their names, which name their environments, and their files.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

import { DevError } from './errors.mjs';

export const MAIN = 'main';
const INFRA = 'infra';

const slug = (name) => name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-');

/** Git's common folder (`<main>/.git`), or undefined without git */
function commonFolder(root) {
	try {
		return execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
	} catch {
		return undefined;
	}
}

/** The main checkout. Without git, this one. */
function mainCheckout(root) {
	const common = commonFolder(root);
	return common ? dirname(common) : root;
}

/**
 * `main` for the main checkout. For a linked worktree (its .git is a file) git's own name of it: the folder's when it was
 * added, unique in the repository, and the same after the folder moved.
 */
export function checkoutName(root) {
	const git = join(root, '.git');
	if (!statSync(git, { throwIfNoEntry: false })?.isFile()) {
		return MAIN;
	}
	const name = slug(/\/worktrees\/([^/]+)\/?$/.exec(readFileSync(git, 'utf8').trim().replaceAll('\\', '/'))?.[1] ?? basename(root));
	if (name === MAIN || name === INFRA || name.endsWith(`-${INFRA}`)) {
		throw new DevError(`A worktree cannot be named "${name}": its containers would have the names of others. Add it again under another name.`);
	}
	return name;
}

/** The names of the checkouts that still exist, as `checkoutName` has them */
export function existingCheckouts(root) {
	const folder = join(commonFolder(root) ?? join(root, '.git'), 'worktrees');
	const worktrees = existsSync(folder) ? readdirSync(folder) : [];
	return new Set([MAIN, ...worktrees.filter((name) => {
		const file = join(folder, name, 'gitdir');
		return existsSync(file) && existsSync(resolve(folder, name, readFileSync(file, 'utf8').trim()));
	}).map(slug)]);
}

/**
 * The Compose projects of a checkout: one of its apps, one of its infrastructure. The main checkout's infrastructure is the
 * project's name alone. That is where 0.3 had the infrastructure of all checkouts, so its data stays the main checkout's.
 */
export const composeProjects = (name, checkout) => ({
	apps: `${name}-${checkout}`,
	infrastructure: checkout === MAIN ? name : `${name}-${checkout}-${INFRA}`,
});

export const isSameFolder = (one, other) => {
	const [a, b] = [one, other].map((path) => statSync(path, { throwIfNoEntry: false, bigint: true }));
	return Boolean(a && b) && a.ino === b.ino && a.dev === b.dev;
};

/** A git-ignored file as this checkout and the main one have it, this one's first; only those that exist */
export const localFiles = (root, path) => [...new Set([root, mainCheckout(root)])].map((folder) => join(folder, path)).filter((file) => existsSync(file));
