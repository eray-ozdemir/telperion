// The domain of a checkout in the tunnel, and the names that no worktree can have there.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { addressesOf } from '../../cli/addresses.mjs';
import { readIdentity } from '../../cli/identity.mjs';
import { folder } from './checkout-fixture.mjs';

const item = (name, ...subdomains) => ({ [name]: { name, ports: [{ host: 4000, container: 4000 }], subdomains } });
const config = {
	name: 'shop', slot: 1, slots: 2, tunnel: { server: 'gate.example.com:7000', zone: 'dev.shop.example.com', identity: 'dev.env' },
	apps: { ...item('web', ''), ...item('api', 'api', 'calendar.shop') }, services: { ...item('idp', 'accounts'), ...item('db') },
};
const root = folder({ 'dev.env': 'FRP_GATE_USER=alice\nDEV_DEVICE=pc\nFRP_GATE_TOKEN=x\n' });
const urls = (checkout) => addressesOf(config, readIdentity(root, config, checkout)).filter(({ proxy }) => proxy).map(({ url }) => url.host);

describe('the domain of a checkout', () => {
	test('the main checkout has none of its own in the name', () => assert.deepEqual(urls('main'),
		['pc.alice.dev.shop.example.com', 'api.pc.alice.dev.shop.example.com', 'calendar.shop.pc.alice.dev.shop.example.com', 'accounts.pc.alice.dev.shop.example.com']));
	test('a worktree has its name', () => assert.deepEqual(urls('task-a'),
		['task-a.pc.alice.dev.shop.example.com', 'api.task-a.pc.alice.dev.shop.example.com', 'calendar.shop.task-a.pc.alice.dev.shop.example.com', 'accounts.task-a.pc.alice.dev.shop.example.com']));
	test('names of proxies do not meet either', () => {
		const proxies = (settings, checkout) => addressesOf(settings, readIdentity(root, settings, checkout)).map(({ proxy }) => proxy).filter(Boolean);
		assert.deepEqual(proxies(config, 'v2').slice(0, 2), ['shop-web-v2.pc', 'shop-api-v2.pc']);
		assert.deepEqual(proxies({ ...config, apps: item('api-v2', 'x') }, 'main')[0], 'shop-api-v2-pc');
	});
	test('it does not depend on the slot', () => assert.deepEqual(readIdentity(root, { ...config, slot: 2 }, 'task-a'), readIdentity(root, config, 'task-a')));

	const refusals = {
		'a subdomain': ['api', /the main checkout has its subdomain "api" there/],
		'the end of a subdomain': ['shop', /the main checkout has its subdomain "calendar\.shop" there/],
		'no DNS label': ['task_a', /must be a DNS label/],
		'too long a one': ['a'.repeat(64), /at most 63 characters/],
		'one that ends in a dash': ['task-', /must be a DNS label/],
	};
	Object.entries(refusals).forEach(([what, [name, message]]) => test(`a worktree named like ${what} is refused`, () => assert.throws(() => readIdentity(root, config, name), message)));
	test('the start of a subdomain is free, and so is any name without a dev.env', () => {
		assert.ok(readIdentity(root, config, 'calendar'));
		assert.equal(readIdentity(folder({}), config, 'api'), undefined);
	});
});
