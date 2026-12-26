// Two checkouts of one project at the same time: their own addresses, services and data, and what becomes of a slot.
//   DEV_CONTAINERS_IMAGE=<tag> node --test test/integration/environments.test.mjs
// Uses ports 10590-10592 and, in the second slot, 20590-20592; not at the same time as containers.test.mjs.

import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import { createFixture } from './fixture.mjs';
import { CONNECT, docker, exec, until } from './harness.mjs';

const name = 'dc-fixture-slots';
const PORT = 10590;
const TASK = 'dc-task';
const OTHER = 'dc-other';

describe('two checkouts of a project', { concurrency: false }, () => {
	const root = createFixture({ name, port: PORT, linker: 'isolated' });
	const git = (...args) => execFileSync('git', ['-c', 'user.name=x', '-c', 'user.email=x@example.com', ...args], { cwd: root, stdio: 'ignore' });
	git('add', '.');
	git('commit', '--message', 'fixture');
	const worktree = (folder) => {
		git('worktree', 'add', '--detach', `../${folder}`);
		const path = join(root, '..', folder);
		copyFileSync(join(root, 'apps/web/.env'), join(path, 'apps/web/.env'));
		return path;
	};
	[TASK, OTHER].forEach((folder) => rmSync(join(root, '..', folder), { recursive: true, force: true }));

	const checkout = (path) => {
		const cli = (...args) => exec(process.execPath, ['dev.mjs', ...args], { cwd: path });
		return { path, cli, info: async () => JSON.parse(await cli('info')) };
	};
	const main = checkout(root);
	const task = checkout(worktree(TASK));
	const other = checkout(worktree(OTHER));
	const output = [];
	const start = ({ path }, app) => {
		const child = spawn(process.execPath, ['dev.mjs', 'run', app], { cwd: path });
		[child.stdout, child.stderr].forEach((stream) => stream.on('data', (chunk) => output.push(chunk)));
		return new Promise((resolve) => child.once('exit', resolve));
	};
	const runs = {};
	const page = async (port) => (await fetch(`http://localhost:${port}/`)).text();
	const infos = {};
	const portOf = (checkoutName, item = 'web') => ({ ...infos[checkoutName].apps, ...infos[checkoutName].services })[item].ports[0].host;
	const list = async (kind, label, format) => (await docker(...kind, '--filter', `label=${label}`, '--format', format)).split('\n').filter(Boolean).sort();
	const mine = (kind, format = '{{.Name}}') => list(kind, `dev.telperion.project=${name}`, format);

	before(async () => {
		writeFileSync(join(task.path, 'libs/shared/src/index.js'), "export const greeting = 'task';\n");
		// The same command in both, at the same moment
		await Promise.all([main, task].map(({ cli }) => cli('env')));
		Object.assign(runs, { main: start(main, 'web'), task: start(task, 'web') });
		await Promise.race([Promise.any(Object.values(runs)).then(() => { throw new Error('An app ended'); }), until('both apps run', async () => (await Promise.all([page(PORT), page(PORT + 10_000)])).length === 2, 80)])
			.catch((error) => { throw new Error(`${error.message}\n${output.join('')}`); });
		await Promise.all([main, task].map(({ cli }) => cli('infra')));
		[infos.main, infos.task] = await Promise.all([main.info(), task.info()]);
	});
	after(async () => {
		// Only this fixture's: by its label, and the Compose projects of its infrastructure
		const labels = [`dev.telperion.project=${name}`, ...[name, `${name}-${TASK}-infra`, `${name}-${OTHER}-infra`].map((project) => `com.docker.compose.project=${project}`)];
		for (const [kind, remove] of [[['ps', '--all'], ['rm', '--force', '--volumes']], [['volume', 'ls'], ['volume', 'rm']], [['network', 'ls'], ['network', 'rm']]]) {
			const found = [...new Set((await Promise.all(labels.map((label) => docker(...kind, '--quiet', '--filter', `label=${label}`)))).flatMap((text) => text.split('\n')).filter(Boolean))];
			await (found.length && docker(...remove, ...found));
		}
		await docker('volume', 'rm', `${name}-pnpm-store`).catch(() => {});
		[root, task.path, other.path].forEach((path) => rmSync(path, { recursive: true, force: true }));
	});

	test('the same app runs in both, each at its own address with its own code', async () => {
		assert.deepEqual([infos.main.slot, infos.task.slot].sort(), [1, 2]);
		assert.deepEqual([await page(portOf('main')), await page(portOf('task'))], ['hello', 'task']);
		assert.deepEqual([infos.main, infos.task].map(({ apps, slot }) => apps.web.ports[0].host - (slot - 1) * 10_000), [PORT, PORT]);
	});
	test('info says where everything is, and nothing secret', async () => {
		const { slot } = infos.task;
		assert.equal(infos.task.base, `${['pc', 'pc-2'][slot - 1]}.alice.dev.example.com`);
		assert.deepEqual(infos.task.composeProjects, { apps: `${name}-${TASK}`, infrastructure: `${name}-${TASK}-infra` });
		assert.deepEqual([infos.task.apps.web.running, infos.task.apps.builder.running, infos.task.services.echo.running], [true, false, true]);
		assert.ok(!JSON.stringify(infos).includes('fixture-only'));
	});
	test('each has its own services, containers and data', async () => {
		await main.cli('exec', 'echo', 'sh', '-c', 'echo main > /data/who');
		await task.cli('exec', 'echo', 'sh', '-c', 'echo task > /data/who');
		assert.deepEqual([await main.cli('exec', 'echo', 'cat', '/data/who'), await task.cli('exec', 'echo', 'cat', '/data/who')], ['main', 'task']);
		assert.deepEqual((await mine(['volume', 'ls'])).filter((volume) => volume.endsWith('_data')), [`${name}-${TASK}-infra_data`, `${name}_data`]);
		await assert.rejects(main.cli('exec', 'echo', 'sh', '-c', 'exit 3'));
		await assert.rejects(main.cli('exec', 'nope', 'true'), /nope does not run in this checkout's environment/);
	});
	test("an app reaches its checkout's service at the address of its slot, and not the other checkout's", async () => {
		runs.builder = start(task, 'builder');
		const container = `${name}-${TASK}-builder-app-1`;
		const connect = (host, port) => docker('exec', container, 'node', '-e', CONNECT, host, String(port));
		await until('the builder', async () => await connect('localhost', portOf('task', 'echo')) === 'open');
		await docker('exec', container, 'node', '-e', 'fetch(process.argv[1]).then((r) => r.text()).then(console.log)', `http://localhost:${portOf('task', 'echo')}/`);
		assert.notEqual(await connect('localhost', portOf('main', 'echo')), 'open');
		const addresses = (await docker('inspect', '--format', '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}', `${name}-echo-net-1`, `${name}-main-web-net-1`)).split(/\s+/).filter(Boolean);
		assert.ok(addresses.length >= 2);
		for (const address of addresses) {
			assert.notEqual(await connect(address, address === addresses.at(-1) ? 3000 : 8080), 'open', address);
		}
		const members = await docker('network', 'inspect', '--format', '{{range .Containers}}{{.Name}} {{end}}', `${name}-${TASK}-app-builder`);
		assert.ok(members.trim().split(' ').every((member) => member.startsWith(`${name}-${TASK}-`)), members);
		await task.cli('stop', 'builder');
		await runs.builder;
	});
	test('each has its own tunnel, at the same time', async () => {
		const lines = await Promise.all([main, task].map(({ cli }) => cli('tunnel')));
		assert.deepEqual(lines, [infos.main, infos.task].map(({ base }) => `echo: https://echo.shop.${base}`));
		await Promise.all([[`${name}-frps-1`, infos.main], [`${name}-${TASK}-infra-frps-1`, infos.task]].map(([server, { base }]) =>
			until(`the tunnel of ${base}`, () => docker('exec', server, 'wget', '-qO-', '--header', `Host: echo.shop.${base}`, 'http://127.0.0.1:8080/'), 30)));
	});
	test('a third checkout is refused, with who has the slots, until one stopped', async () => {
		await assert.rejects(other.cli('env'), new RegExp(`All 2 address slots of ${name} are taken:\\n {2}slot 1: .*\\n {2}slot 2: .*`));
		await assert.rejects(other.cli('info'), /no address slot now/);
		await task.cli('infra', 'stop');
		await assert.rejects(other.cli('env'), /are taken/);
		await task.cli('stop');
		await runs.task;
		await other.cli('infra');
		assert.equal((await other.info()).slot, infos.task.slot);
		await assert.rejects(task.cli('info'), /no address slot now/);
	});
	test('a checkout that gets another slot has its addresses in its .env, its secrets and its data', async () => {
		const env = () => readFileSync(join(task.path, 'apps/builder/.env'), 'utf8');
		const before = env();
		await main.cli('infra', 'stop');
		await main.cli('stop');
		await runs.main;
		await task.cli('infra');
		const now = await task.info();
		assert.equal(now.slot, infos.main.slot);
		assert.equal(env(), before.replace(infos.task.base, infos.main.base).replace(infos.task.addresses.DEV_WEB_URL, infos.main.addresses.DEV_WEB_URL));
		assert.notEqual(env(), before);
		assert.equal(await task.cli('exec', 'echo', 'cat', '/data/who'), 'task');
	});
	test('stopped, a checkout has no networks left, and its next start works and takes its last slot again', async () => {
		await Promise.all([task, other].map(({ cli }) => cli('infra', 'stop')));
		assert.deepEqual((await mine(['network', 'ls'])).filter((network) => network.includes('-app-')), []);
		const run = start(task, 'web');
		await until('the app again', async () => await page(infos.main.apps.web.ports[0].host) === 'task', 40);
		assert.equal((await task.info()).slot, infos.main.slot);
		await task.cli('stop');
		await run;
	});
	test('list shows them all; prune shows and then deletes only what lost its folder', async () => {
		git('worktree', 'remove', '--force', `../${TASK}`);
		assert.match(await main.cli('list'), new RegExp(`${TASK} .*\\(gone\\)`));
		const volumes = await mine(['volume', 'ls']);
		assert.match(await main.cli('prune'), new RegExp(`${name}-${TASK}-infra_data.*Nothing is deleted yet`, 's'));
		assert.deepEqual(await mine(['volume', 'ls']), volumes);
		await assert.rejects(main.cli('prune', OTHER, '--delete'), /still has its folder/);
		await main.cli('prune', '--delete');
		assert.deepEqual(await mine(['volume', 'ls']), volumes.filter((volume) => !volume.startsWith(`${name}-${TASK}`)));
		assert.ok(volumes.includes(`${name}_data`));
		assert.equal((await mine(['ps', '--all'], '{{.Names}}')).filter((container) => container.includes(TASK)).length, 0);
	});
	test('fixed names in the Compose file are refused with what to change', async () => {
		const file = join(root, 'infrastructure.yml');
		writeFileSync(file, readFileSync(file, 'utf8').replace('  echo:\n', '  echo:\n    container_name: echo\n'));
		await assert.rejects(main.cli('infra'), /services\.echo: remove "container_name: echo"/);
	});
});
