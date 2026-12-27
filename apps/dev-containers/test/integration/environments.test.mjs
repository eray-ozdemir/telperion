// Two checkouts of one project at the same time: their own addresses, services and data, and what becomes of a slot.
//   DEV_CONTAINERS_IMAGE=<tag> node --test test/integration/environments.test.mjs
// Uses ports 10590-10592 and, in the second slot, 20590-20592; not at the same time as containers.test.mjs.

import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import { createFixture } from './fixture.mjs';
import { CONNECT, docker, exec, removeAll, until } from './harness.mjs';

const name = 'dc-fixture-slots';
const PORT = 10590;
const TASK = 'dc-task';
const OTHER = 'dc-other';
const TAKEN = 'dc-taken';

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
	[TASK, OTHER, TAKEN].forEach((folder) => rmSync(join(root, '..', folder), { recursive: true, force: true }));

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
	const mine = async (kind, format = '{{.Name}}') => (await docker(...kind, '--filter', `name=${name}`, '--format', format)).split('\n').filter(Boolean).sort();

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
		await removeAll(name, [`${name}-${TASK}-infra`, `${name}-${OTHER}-infra`]);
		[root, task.path, other.path, join(root, '..', TAKEN)].forEach((path) => rmSync(path, { recursive: true, force: true }));
	});

	test('the same app runs in both, each at its own address with its own code', async () => {
		assert.deepEqual([infos.main.slot, infos.task.slot].sort(), [1, 2]);
		assert.deepEqual([await page(portOf('main')), await page(portOf('task'))], ['hello', 'task']);
		assert.deepEqual([infos.main, infos.task].map(({ apps, slot }) => apps.web.ports[0].host - (slot - 1) * 10_000), [PORT, PORT]);
	});
	test('info says where everything is, and nothing secret', async () => {
		assert.deepEqual([infos.main.base, infos.task.base], ['pc.alice.dev.example.com', `${TASK}.pc.alice.dev.example.com`]);
		assert.deepEqual(infos.task.composeProjects, { apps: `${name}-${TASK}`, infrastructure: `${name}-${TASK}-infra` });
		assert.deepEqual([infos.task.apps.web.running, infos.task.apps.builder.running, infos.task.services.echo.running], [true, false, true]);
		assert.deepEqual(infos.task.endpoints, {
			web: { target: 'web', url: infos.task.apps.web.url, check: '/', proxy: null },
			echo: { target: 'echo', url: `https://echo.shop.${infos.task.base}`, check: '/ping', proxy: `${name}-echo-${TASK}.pc` },
		});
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
	test('a service with "egress": "none" answers, and opens no connection', async () => {
		const container = infos.task.services.echo.container;
		const connect = (host, port) => docker('exec', container, 'node', '-e', CONNECT, host, String(port));
		assert.equal((await fetch(`http://localhost:${portOf('task', 'echo')}/`)).status, 200);
		assert.notEqual(await connect('1.1.1.1', 443), 'open');
		const frps = await docker('inspect', '--format', '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}', `${name}-${TASK}-infra-frps-1`);
		assert.notEqual(await connect(frps, 7000), 'open');
		assert.equal(await docker('inspect', '--format', '{{.HostConfig.CapAdd}} {{.HostConfig.NetworkMode}}', container).then((text) => text.replace(/[0-9a-f]{64}/, 'id')), '[] container:id');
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
	test('status sees what runs, the tunnel and every address, and fails for what is wrong', async () => {
		const failing = async (...args) => (await assert.rejects(task.cli('status', ...args), (error) => Boolean(failing.text = error.message)), failing.text);
		// The fixture's domain does not exist, so the one public address has no answer
		const text = await failing();
		assert.match(text, /\[ok\] +web +Up/);
		assert.match(text, /\[warn\] +builder +not running/);
		['echo', 'echo-net', 'frps'].forEach((service) => assert.match(text, new RegExp(`\\[ok\\] +${service} +Up`)));
		assert.match(text, /\[ok\] +logged in to frps:7000\n +\[ok\] +dc-fixture-slots-echo-dc-task\.pc is public/);
		assert.match(text, new RegExp(`\\[ok\\] +web +http://localhost:${portOf('task')}/ -> 200`));
		assert.match(text, /\[FAIL\] +echo +https:\/\/echo\.shop\.\S+\/ping -> ENOTFOUND/);
		assert.ok(!text.includes('fixture-only'));
		assert.match(await failing('builder'), /\[FAIL\] +builder +not running/);
		await assert.rejects(task.cli('status', 'nope'), /Unknown app "nope"/);
	});
	test('status is content with a checkout on localhost, where all that was asked for runs', async () => {
		const identity = readFileSync(join(root, 'dev.env'));
		rmSync(join(root, 'dev.env'));
		await main.cli('tunnel', 'stop');
		assert.match(await main.cli('status', 'web'), new RegExp(`echo +http://localhost:${portOf('main', 'echo')}/ping -> 200`));
		writeFileSync(join(root, 'dev.env'), identity);
	});
	test('logs has the past, and goes on after the container was made again', async () => {
		assert.match(await task.cli('logs', 'web', '--follow=false'), /listening/);
		await assert.rejects(task.cli('logs', 'builderx'), /builderx has no container/);
		const child = spawn(process.execPath, ['dev.mjs', 'logs', 'frpc'], { cwd: task.path });
		let text = '';
		child.stdout.on('data', (chunk) => { text += chunk; });
		const logins = () => text.match(/login to server success/g)?.length ?? 0;
		try {
			await until('the first log', () => logins() === 1, 20);
			await task.cli('tunnel', 'stop');
			await task.cli('tunnel');
			await until('the log of the next container', () => logins() === 2, 30);
		} finally {
			execFileSync(...(process.platform === 'win32' ? ['taskkill', ['/T', '/F', '/PID', String(child.pid)]] : ['kill', [String(child.pid)]]), { stdio: 'ignore' });
		}
	});
	test('a third checkout is refused, with who has the slots, until one stopped', async () => {
		await assert.rejects(other.cli('env'), new RegExp(`All 2 slots of ${name} are taken:\\n {2}slot 1: .*\\n {2}slot 2: .*`));
		await assert.rejects(other.cli('info'), /no slot now/);
		await task.cli('infra', 'stop');
		await assert.rejects(other.cli('env'), /are taken/);
		await task.cli('stop');
		await runs.task;
		await other.cli('infra');
		assert.equal((await other.info()).slot, infos.task.slot);
		await assert.rejects(task.cli('info'), /no slot now/);
	});
	test('a checkout that gets another slot has its ports in its .env, and the same public address, secrets and data', async () => {
		const env = () => readFileSync(join(task.path, 'apps/builder/.env'), 'utf8');
		const before = env();
		await main.cli('infra', 'stop');
		await main.cli('stop');
		await runs.main;
		await task.cli('infra');
		const now = await task.info();
		assert.equal(now.slot, infos.main.slot);
		assert.equal(now.base, infos.task.base);
		assert.ok(before.includes(`ECHO_URL=https://echo.shop.${infos.task.base}\n`));
		assert.equal(env(), before.replace(infos.task.addresses.DEV_WEB_URL, infos.main.addresses.DEV_WEB_URL));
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
	test('an .env with an address of 0.4 gets the one of now, with its secret', async () => {
		const file = join(root, 'apps/builder/.env');
		const now = readFileSync(file, 'utf8');
		writeFileSync(file, now.replace('echo.shop.pc.', 'echo.shop.pc-2.'));
		assert.match(await main.cli('infra'), /apps[\\/]builder[\\/]\.env has the addresses of now: slot \d, https:\/\/pc\.alice\.dev\.example\.com/);
		assert.equal(readFileSync(file, 'utf8'), now);
	});
	test('a worktree with the name of a subdomain is refused, unless it has no tunnel', async () => {
		const path = join(root, '..', TAKEN);
		git('worktree', 'add', '--detach', `../${TAKEN}`);
		const taken = checkout(path);
		const config = join(path, 'dev-containers.json');
		writeFileSync(config, readFileSync(config, 'utf8').replace('echo.shop', `echo.${TAKEN}`));
		await assert.rejects(taken.cli('env'), new RegExp(`The worktree "${TAKEN}" cannot have a domain in the tunnel:\\n {2}the main checkout has its subdomain "echo\\.${TAKEN}" there`));
		writeFileSync(config, readFileSync(config, 'utf8').replace('"dev.env"', '"none.env"'));
		await taken.cli('env');
		git('worktree', 'remove', '--force', `../${TAKEN}`);
		await main.cli('prune', '--delete');
	});
	test('fixed names in the Compose file are refused with what to change', async () => {
		const file = join(root, 'infrastructure.yml');
		writeFileSync(file, readFileSync(file, 'utf8').replace('  echo:\n', '  echo:\n    container_name: echo\n'));
		await assert.rejects(main.cli('infra'), /services\.echo: remove "container_name: echo"/);
	});
});
