import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { addressesOf } from '../../cli/addresses.mjs';
import { readFrpcLog } from '../../cli/frpc-log.mjs';
import { addressLines, appLines, report, requestLines, serviceLines, tunnelLines } from '../../cli/status.mjs';

const TUNNEL = { server: 'gate.example.com:7000', zone: 'dev.example.com', identity: '.workspace/dev.env' };
const marks = (lines) => lines.map(({ text }) => text.trim().split(' ')[0]);
const fails = (lines) => report([['x', lines]]).failed;

describe("frpc's log", () => {
	const success = (proxy) => `2026-01-01 10:00:00.000 [I] [client/control.go:172] [6c6f] [${proxy}] start proxy success`;
	const attempt = '2026-01-01 10:00:00.000 [I] [client/service.go:331] try to connect to server...';
	const login = '2026-01-01 10:00:00.000 [I] [client/service.go:315] [6c6f] login to server success, get run id [6c6f]';
	const read = (lines, proxies = ['shop-web-pc']) => readFrpcLog(lines.join('\r\n'), proxies);

	test('a name with or without the user before it is public', () =>
		['shop-web-pc', 'alice.shop-web-pc'].forEach((name) => assert.deepEqual(read([attempt, login, success(name)]), { loggedIn: true, proxies: [{ name: 'shop-web-pc', state: 'public' }], problems: [] })));
	test('the name of another slot is not taken for it', () => assert.equal(read([attempt, login, success('shop-web-pc-2')]).proxies[0].state, 'unknown'));
	test('only the last attempt counts', () => {
		const { loggedIn, proxies, problems } = read(['[E] old', attempt, login, success('shop-web-pc'), attempt, '[W] connect to server error: dial tcp: connection refused']);
		assert.deepEqual([loggedIn, proxies[0].state, problems], [false, 'failed', ['[W] connect to server error: dial tcp: connection refused']]);
	});
	test('the banner and configuration that the image prints are no problems', () => assert.deepEqual(read(['error_page = "x"', 'Starting FRP client...', attempt, login]).problems, []));
	test('no more than the last ten problems; an empty log', () => {
		assert.equal(read([attempt, ...Array.from({ length: 30 }, (_, index) => `[E] ${index}`)]).problems.at(0), '[E] 20');
		assert.deepEqual(read([]), { loggedIn: false, proxies: [{ name: 'shop-web-pc', state: 'unknown' }], problems: [] });
	});
});

describe('status', () => {
	test('an app that does not run fails only when it was asked for', () => {
		const apps = [{ name: 'web', container: { status: 'Up 3 minutes' } }, { name: 'api' }];
		assert.deepEqual(marks(appLines(apps, [])), ['[ok]', '[warn]']);
		assert.equal(fails(appLines(apps, ['web'])), false);
		assert.equal(fails(appLines(apps, ['api'])), true);
	});
	test('services: healthy, starting, unhealthy, ended, done and missing', () => {
		const container = (service, state, status) => ({ service, state, status });
		const lines = serviceLines(['db', 'gone', 'stopped'], [
			container('a', 'running', 'Up 1 minute (healthy)'), container('b', 'running', 'Up 1 second (health: starting)'), container('c', 'running', 'Up 1 minute (unhealthy)'),
			container('db', 'running', 'Up 1 minute'), container('job', 'exited', 'Exited (0) 2 minutes ago'), container('jobfailed', 'exited', 'Exited (1) 2 minutes ago'), container('stopped', 'exited', 'Exited (0) 2 minutes ago'),
		]);
		assert.deepEqual(marks(lines), ['[ok]', '[warn]', '[FAIL]', '[ok]', '[ok]', '[FAIL]', '[FAIL]', '[FAIL]']);
		assert.match(lines.at(-1).text, /gone +not created/);
	});
	test('a path of the config must succeed, a first page may refuse; an app that does not run is not asked', () => {
		const address = (changes) => ({ name: 'api', url: new URL('https://api.example.com'), check: '/health', checked: true, proxy: 'p', ...changes });
		const failed = (changes, answer) => fails(requestLines([{ address: address(changes), answer }], []));
		assert.deepEqual([200, 302, 404, 500].map((status) => failed({}, { status })), [false, false, true, true]);
		assert.deepEqual([200, 401, 404, 502].map((status) => failed({ checked: false, check: '/' }, { status })), [false, false, false, true]);
		assert.match(requestLines([{ address: address(), answer: { status: 502 } }], []).at(0).text, /api\.example\.com\/health -> 502 \(the gateway answers, the app does not\)/);
		assert.match(requestLines([{ address: address(), answer: { error: 'ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR' } }], ['web']).map(({ text }) => text).join('\n'), /no certificate.*\n.*does not run: web/);
	});
	test('the tunnel: not there, not wanted, and one that lacks a name', () => {
		const container = { running: true };
		const proxies = ['shop-web-pc'];
		assert.equal(fails(tunnelLines(TUNNEL, [], undefined)), false);
		assert.match(report([['x', tunnelLines(TUNNEL, proxies, undefined)]]).text, /FAIL.*"tunnel" starts it/);
		assert.equal(fails(tunnelLines(TUNNEL, proxies, container, { loggedIn: true, proxies: [{ name: 'shop-web-pc', state: 'public' }], problems: ['[W] x'] })), false);
		const { text, failed } = report([['x', tunnelLines(TUNNEL, proxies, container, { loggedIn: true, proxies: [{ name: 'shop-web-pc', state: 'unknown' }], problems: [] })]]);
		assert.equal(failed, true);
		assert.match(text, /does not know it.*Hints:.*\*\.<FRP_GATE_USER>\.dev\.example\.com/s);
	});
	test('addresses: only what speaks HTTP gets a scheme; further ports and debuggers', () => {
		const port = (host) => ({ host, container: 1 });
		const config = {
			name: 'shop', apps: { api: { name: 'api', ports: [port(4010), port(4011)], debugPorts: [port(4090)], subdomains: ['api', 'npm'], checks: { api: '/health' } } },
			services: { db: { name: 'db', ports: [port(4030)], subdomains: [], checks: {} } },
		};
		assert.deepEqual(addressLines(config, addressesOf(config)).map(({ text }) => text.trim().replace(/ +/g, ' ')),
			['api http://localhost:4010', 'npm http://localhost:4010 (api)', 'db localhost:4030', 'api localhost:4011', 'api localhost:4090 (debugger)']);
	});
});
