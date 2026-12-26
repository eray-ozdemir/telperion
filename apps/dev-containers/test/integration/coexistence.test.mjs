// Checkouts with 0.3 next to those with environments. 0.3 is played by containers with its labels and by the lookups of its
// commands, copied from it, so no old image is needed. What they are must not be changed: 0.3 is released.
//   DEV_CONTAINERS_IMAGE=<tag> node --test test/integration/coexistence.test.mjs
// Uses ports 10595, 20595, ... only, so it can run next to environments.test.mjs.

import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { after, describe, test } from 'node:test';

import { createFixture } from './fixture.mjs';
import { docker, exec, image, removeAll } from './harness.mjs';

const name = 'dc-fixture-old';

describe('next to dev-containers 0.3', { concurrency: false }, () => {
	const root = createFixture({ name, port: 10593, linker: 'isolated' });
	const cli = (...args) => exec(process.execPath, ['dev.mjs', ...args], { cwd: root });
	const slot = async () => JSON.parse(await cli('info')).slot;
	const lines = (text) => text.split('\n').filter(Boolean);
	const filters = (labels) => Object.entries(labels).flatMap(([key, value]) => ['--filter', `label=dev.telperion.${key}=${value}`]);

	/** An app as 0.3 runs it in another checkout, whose folder is gone */
	const startOld = (app) => docker('run', '--detach', '--init', '--network', 'none', '--name', `${name}-old-${app}`,
		...Object.entries({ project: name, checkout: 'old', 'checkout-path': '/gone/old', app, part: 'app' }).flatMap(([key, value]) => ['--label', `dev.telperion.${key}=${value}`]), image, 'sleep', '300');
	/** What `run` of 0.3 takes for the same app in another checkout; `stop` and `recreate` of a checkout look for its containers and volumes */
	const oldSeesApp = async (app) => lines(await docker('ps', ...filters({ project: name, app }), '--format', '{{.Names}}'));
	const oldRecreates = async (checkout) => (await Promise.all([['ps', '--all'], ['volume', 'ls']].map((list) => docker(...list, '--quiet', ...filters({ project: name, checkout }))))).flatMap(lines);

	after(async () => {
		await removeAll(name);
		rmSync(root, { recursive: true, force: true });
	});

	test('its apps hold slot 1, so a checkout here gets another', async () => {
		await startOld('web');
		await cli('infra');
		assert.equal(await slot(), 2);
		assert.match(await cli('list'), /slot 1 +old +web .*\/gone\/old \(gone\)/);
	});
	test('its commands find nothing of an environment: they refuse no app and delete no data', async () => {
		assert.deepEqual(await oldSeesApp('web'), [`${name}-old-web`]);
		assert.deepEqual(await oldRecreates('main'), []);
		assert.deepEqual(lines(await docker('volume', 'ls', '--quiet', '--filter', `name=${name}_data`)), [`${name}_data`]);
	});
	test('one that starts in slot 1 while it is taken is named, before a port is', async () => {
		await cli('infra', 'stop');
		await docker('rm', '--force', `${name}-old-web`, `${name}-main-slot`);
		await cli('infra');
		assert.equal(await slot(), 1);
		await startOld('builder');
		await assert.rejects(cli('infra'), /has slot 1 of dc-fixture-old, and so has another one, which dev-containers 0\.3 started:\n {2}old \(\/gone\/old\): builder/);
	});
	test('stopped, the checkout here takes another slot; prune deletes what 0.3 left', async () => {
		await cli('infra', 'stop');
		await cli('infra');
		assert.equal(await slot(), 2);
		await cli('prune', '--delete');
		assert.deepEqual(await oldSeesApp('builder'), []);
		assert.equal(await slot(), 2);
	});
});
