import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { checkoutName, composeProjects, existingCheckouts, isSameFolder } from '../../cli/checkout.mjs';
import { describe as describeEnvironment, pruned } from '../../cli/environment-commands.mjs';
import { lastSlot } from '../../cli/environments.mjs';
import { fixedNames } from '../../cli/fixed-names.mjs';
import { folder } from './checkout-fixture.mjs';

describe('the name of a checkout', () => {
	const main = folder({ 'a.txt': 'x' });
	const git = (...args) => execFileSync('git', ['-c', 'user.name=x', '-c', 'user.email=x@example.com', ...args], { cwd: main, stdio: 'ignore' });
	git('init');
	git('add', '.');
	git('commit', '-m', 'x');
	const add = (path) => {
		git('worktree', 'add', '--detach', path);
		return join(main, path);
	};

	test('main, and the name git has for a worktree: it stays when the folder moves', () => {
		const worktree = add('one/Task A');
		assert.deepEqual([checkoutName(main), checkoutName(worktree)], ['main', 'task-a']);
		renameSync(worktree, join(main, 'moved'));
		assert.equal(checkoutName(join(main, 'moved')), 'task-a');
	});
	test('two worktrees whose folders have the same name differ', () => {
		const [first, second] = [add('x/same'), join(main, 'y/same')];
		git('worktree', 'add', '--detach', 'y/same');
		assert.notEqual(checkoutName(first), checkoutName(second));
	});
	test('one that would get the containers of others is refused', () => {
		assert.throws(() => checkoutName(add('x/main')), /cannot be named "main"/);
		assert.throws(() => checkoutName(add('x/task-infra')), /cannot be named "task-infra"/);
	});
	test('those that exist: a deleted folder is not among them, before git forgot it too', () => {
		const worktree = add('deleted');
		assert.ok(existingCheckouts(worktree).has('deleted'));
		rmSync(worktree, { recursive: true });
		assert.deepEqual([existingCheckouts(main).has('deleted'), existingCheckouts(main).has('main')], [false, true]);
	});
	test('the same folder under two names', () => assert.deepEqual([isSameFolder(main, join(main, 'x/..')), isSameFolder(main, join(main, 'x')), isSameFolder(main, join(main, 'nope'))], [true, false, false]));
	test("Compose projects: the main checkout's infrastructure is where 0.3 had it", () => {
		assert.deepEqual(composeProjects('shop', 'main'), { apps: 'shop-main', infrastructure: 'shop' });
		assert.deepEqual(composeProjects('shop', 'a'), { apps: 'shop-a', infrastructure: 'shop-a-infra' });
	});
});

describe('names that are the same for every checkout', () => {
	test('a file without any passes', () => assert.deepEqual(fixedNames({ services: { db: { ports: [{ target: 1 }], network_mode: 'service:net' } }, volumes: { data: { name: 'shop_data' } }, networks: { default: { name: 'shop_default' } } }, 'shop'), []));
	test('each is named with what to change', () => {
		const problems = fixedNames({
			services: { db: { container_name: 'shop-db' }, admin: { ports: [{ published: '4040', target: 80 }] }, host: { network_mode: 'host' } },
			volumes: { data: { name: 'shop_data', external: true }, other: { name: 'mine' } }, networks: { web: { name: 'shop-app-web', external: true } },
		}, 'shop').join('\n');
		[/services\.db: remove "container_name: shop-db".*"exec db/, /services\.admin: move the port "4040:80" to dev-containers\.json/, /services\.host: "network_mode: host"/,
			/volumes\.data: remove "external".*"shop_data" stays as it is/, /volumes\.other: remove "name".*"mine"/, /networks\.web: remove "external".*"uses"/].forEach((pattern) => assert.match(problems, pattern));
	});
});

describe('environments', () => {
	test("a checkout's last slot is what its record says, else what its containers do", () => {
		const containers = [{ checkout: 'a', slot: 2, part: 'app' }, { checkout: 'b', slot: 4, part: 'app' }, { checkout: 'a', slot: 3, part: 'slot' }];
		assert.deepEqual(['a', 'b', 'c'].map((name) => lastSlot(containers, name)), [3, 4, undefined]);
	});
	test('prune takes what lost its folder; one with a folder never, one of unknown folder only by name', () => {
		const environments = [{ checkout: 'main', state: 'here', path: '/main' }, { checkout: 'a', state: 'gone' }, { checkout: 'b', state: 'unknown' }];
		assert.deepEqual(pruned(environments, []).map(({ checkout }) => checkout), ['a']);
		assert.deepEqual(pruned(environments, ['b']).map(({ checkout }) => checkout), ['b']);
		assert.throws(() => pruned(environments, ['main']), /main still has its folder \(\/main\)/);
		assert.throws(() => pruned(environments, ['c']), /no environment "c"/);
	});
	test('info: addresses, Compose projects and what runs', () => {
		const port = { host: 14000, container: 4000 };
		const app = { name: 'web', ports: [port], debugPorts: [], subdomains: [''] };
		const db = { name: 'db', ports: [{ host: 14030, container: 5432 }], subdomains: [] };
		const context = {
			root: '/work/a', checkout: 'a', projects: composeProjects('shop', 'a'), identity: { device: 'pc-2', base: 'pc-2.alice.dev.shop.example.com', file: '/dev.env' },
			config: { name: 'shop', slot: 2, slots: 4, apps: { web: app }, services: { db } },
		};
		const running = { checkout: 'a', running: true, composeProject: 'shop-a-infra', service: 'db', name: 'shop-a-infra-db-1' };
		assert.deepEqual(describeEnvironment(context, [running]), {
			name: 'shop', checkout: 'a', path: '/work/a', slot: 2, running: true, base: 'pc-2.alice.dev.shop.example.com',
			composeProjects: { apps: 'shop-a', infrastructure: 'shop-a-infra' },
			addresses: { DEV_WEB_URL: 'https://pc-2.alice.dev.shop.example.com', DEV_WEB_HOST: 'pc-2.alice.dev.shop.example.com', DEV_DB_URL: 'http://localhost:14030', DEV_DB_HOST: 'localhost:14030' },
			endpoints: { web: { target: 'web', url: 'https://pc-2.alice.dev.shop.example.com', check: '/', proxy: 'shop-web-pc-2' }, db: { target: 'db', url: 'http://localhost:14030', check: null, proxy: null } },
			apps: { web: { url: 'https://pc-2.alice.dev.shop.example.com', host: 'pc-2.alice.dev.shop.example.com', ports: [port], debugPorts: [], running: false, container: null } },
			services: { db: { url: 'http://localhost:14030', host: 'localhost:14030', ports: db.ports, running: true, container: 'shop-a-infra-db-1' } },
		});
	});
});
