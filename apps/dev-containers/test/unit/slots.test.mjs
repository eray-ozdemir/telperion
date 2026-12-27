import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { assertAlone, atSlot, chooseSlot, deviceAt, freeSlot } from '../../cli/slots.mjs';

const config = { name: 'shop', slot: 1, slots: 3, apps: { web: { ports: [{ host: 4000, container: 3000 }], debugPorts: [{ host: 4090, container: 4090 }] } }, services: { db: { ports: [{ host: 4030, container: 5432 }] } } };
const holder = (checkout, slot) => ({ checkout, slot, path: `/work/${checkout}` });

describe('choosing a slot', () => {
	const cases = {
		'the second one, when nothing runs: slot 1 is for the main checkout': [[], undefined, 2],
		'the first one too, when no other is free': [[holder('b', 2), holder('c', 3)], undefined, 1],
		'the first free one': [[holder('main', 1), holder('b', 2)], undefined, 3],
		'its last one, when that is free': [[holder('main', 1)], 3, 3],
		'another one, when its last one is taken': [[holder('main', 1)], 1, 2],
		'the one it holds, whatever it had last': [[holder('main', 1), holder('a', 2)], 3, 2],
		'not a last one that the config no longer has': [[], 9, 2],
		'the one it holds, when all are taken': [[holder('main', 1), holder('b', 2), holder('a', 3)], undefined, 3],
	};
	Object.entries(cases).forEach(([name, [holders, last, slot]]) => test(name, () => assert.equal(chooseSlot(config, 'a', holders, last), slot)));
	test('the main checkout gets the first one', () => assert.equal(chooseSlot(config, 'main', [], undefined), 1));
	test('a slot that 0.3 came into is refused, with who is there', () => {
		assertAlone(config, 'a', 1, [holder('a', 1), holder('b', 2)]);
		assert.throws(() => assertAlone(config, 'a', 1, [holder('a', 1), { ...holder('old', 1), app: 'web' }]), /slot 1 of shop, and so has another one, which dev-containers 0\.3 started:\n {2}old \(\/work\/old\): web\n/);
	});
	test('names who has them, once each, when all are taken', () => {
		const holders = [holder('c', 3), holder('main', 1), holder('main', 1), holder('b', 2)];
		assert.equal(freeSlot(config, 'a', holders), undefined);
		assert.throws(() => chooseSlot(config, 'a', holders), /All 3 address slots of shop are taken:\n {2}slot 1: main \(\/work\/main\)\n {2}slot 2: b \(\/work\/b\)\n {2}slot 3: c \(\/work\/c\)\n.*"infra stop"/);
	});
});

describe('the addresses of a slot', () => {
	test('host ports are 10000 apart, container ports stay', () => {
		const { slot, apps, services } = atSlot(config, 3);
		assert.equal(slot, 3);
		assert.deepEqual([apps.web.ports, apps.web.debugPorts, services.db], [[{ host: 24000, container: 3000 }], [{ host: 24090, container: 4090 }], { ports: [{ host: 24030, container: 5432 }] }]);
	});
	test('slot 1 is the config as it is, also from another slot', () => {
		assert.deepEqual(atSlot(config, 1), config);
		assert.deepEqual(atSlot(atSlot(config, 3), 1), config);
	});
	test('the device', () => assert.deepEqual([1, 2, 4].map((slot) => deviceAt('pc', slot)), ['pc', 'pc-2', 'pc-4']));
});
