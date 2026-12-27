// A checkout in another slot than the first: everything that has an address follows.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { composeProjects } from '../../cli/checkout.mjs';
import { composeDefinition } from '../../cli/compose.mjs';
import { readConfig } from '../../cli/config.mjs';
import { refreshEnvFiles } from '../../cli/env-refresh.mjs';
import { readIdentity } from '../../cli/identity.mjs';
import { infrastructureDefinition } from '../../cli/infrastructure.mjs';
import { placedAt } from '../../cli/slot-lease.mjs';
import { atSlot } from '../../cli/slots.mjs';
import { readPackages } from '../../cli/workspace.mjs';
import { folder, write } from './checkout-fixture.mjs';

const API = { ports: ['4010:3000'], subdomain: 'api', egress: 'public', uses: ['db'], env: { SELF: '${DEV_API_URL}/x', DB: '${DEV_DB_HOST}' } };
const read = (changes = {}) => {
	const root = folder({
		'package.json': {}, 'pnpm-workspace.yaml': "packages: ['apps/*']\n", 'apps/api/package.json': { name: 'api' }, 'infra.yml': '',
		'apps/api/.env.example': '# api\nURL=${DEV_API_URL} # where\nDB=${DEV_DB_HOST}\nOWN=${DEV_DB_URL}\nSECRET=<generated>\nLEVEL=info\n',
		'dev.env': 'FRP_GATE_USER=alice\nDEV_DEVICE=pc\nFRP_GATE_TOKEN=token-that-must-not-leak\n',
		'dev-containers.json': {
			name: 'shop', infrastructure: 'infra.yml', services: { db: { ports: ['4030:5432'] } }, tunnel: { server: 'gate.example.com:7000', zone: 'dev.shop.example.com', identity: 'dev.env' },
			envTemplates: ['apps/api/.env.example'], apps: { api: API }, ...changes,
		},
	});
	const packages = readPackages(root);
	return { root, packages, config: readConfig(root, packages), image: 'i', checkout: 'a', projects: composeProjects('shop', 'a') };
};

describe('in slot 2', () => {
	const context = placedAt(read(), 2);
	const composed = { services: { db: { networks: { default: null } }, job: { networks: { default: null } } }, volumes: { data: { name: 'shop-a-infra_data' }, old: { name: 'shop-a-infra_old' } } };
	const infrastructure = infrastructureDefinition(context, composed, [{ name: 'shop-a-infra_old', environment: 'shop', checkout: 'a', path: '/before' }]);
	const { services } = composeDefinition(context, context.config.apps.api, 'serve', 'deps');

	test('ports on this machine move, those in the containers stay', () => {
		assert.deepEqual(services['api-net'].ports, ['127.0.0.1:14010:3000']);
		assert.deepEqual(infrastructure.services.db.ports, ['127.0.0.1:14030:5432']);
	});
	test('localhost in the container has the services and the app at the ports of this machine', () => assert.deepEqual(
		JSON.parse(services['api-app'].environment.FORWARD_PORTS), [{ port: 14030, host: 'db', to: 5432 }, { port: 14010, host: '127.0.0.1', to: 3000 }]));
	test('addresses in the "env" of the config', () => {
		const { SELF, DB } = services['api-app'].environment;
		assert.deepEqual([SELF, DB], ['https://api.a.pc.alice.dev.shop.example.com/x', 'localhost:14030']);
	});
	test('the tunnel has names of its own', () => assert.match(infrastructure.configs.frpc.content, /name = "shop-api-a\.pc"\ntype = "http"\ncustomDomains = \["api\.a\.pc\.alice\.dev\.shop\.example\.com"\]/));
	test("the networks are the checkout's", () => assert.equal(infrastructure.networks['app-api'].name, 'shop-a-app-api'));
	test('every container says whose it is and which slot it holds', () => {
		[infrastructure.services.db, infrastructure.services.job, infrastructure.services.frpc, services['api-app']].forEach(({ labels }) =>
			assert.deepEqual([labels['dev.telperion.checkout'], labels['dev.telperion.checkout-path'], labels['dev.telperion.slot']], ['a', context.root, '2']));
	});
	test('0.3 sees the apps of slot 1, whose ports it uses, and nothing else of an environment', () => {
		const seen = ({ labels }) => labels['dev.telperion.project'];
		const first = placedAt(read(), 1);
		assert.equal(seen(composeDefinition(first, first.config.apps.api, 'serve', 'deps').services['api-app']), 'shop');
		[services['api-app'], infrastructure.services.db, infrastructureDefinition(first, composed).services.db, infrastructure.volumes.data].forEach((item) => assert.equal(seen(item), undefined));
		assert.deepEqual(infrastructureDefinition({ ...context, checkout: 'main' }, composed).volumes.data, { labels: {} });
	});
	test('a volume that exists keeps its labels, so Compose does not offer to delete it; none has a slot', () => {
		assert.equal(infrastructure.volumes.data.labels['dev.telperion.checkout-path'], context.root);
		assert.equal(infrastructure.volumes.old.labels['dev.telperion.checkout-path'], '/before');
		assert.ok(!JSON.stringify(infrastructure.volumes).includes('slot'));
		assert.deepEqual(infrastructureDefinition(context, composed, [{ name: 'shop-a-infra_old', project: '', checkout: '', path: '' }]).volumes.old, { labels: {} });
	});
});

describe('the .env files of a checkout that got another slot', () => {
	const { root, config } = read();
	const file = (text) => write(root, { 'apps/api/.env': text });
	const refresh = (slot, checkout = 'a') => { const placed = atSlot(config, slot); return refreshEnvFiles(root, placed, readIdentity(root, placed, checkout)); };
	const OWN = 'https://api.a.pc.alice.dev.shop.example.com';
	const MAIN = 'https://api.pc.alice.dev.shop.example.com';
	const now = () => readFileSync(join(root, 'apps/api/.env'), 'utf8');
	const at = (url, port, rest) => `# api\nURL=${url} # where\nDB=localhost:${port}\nOWN=${rest}`;
	const FILLED = 'SECRET=mine\nLEVEL=debug\nMINE=1\n';

	test('addresses follow; secrets, changed and added lines stay', () => {
		file(at(OWN, 4030, `http://localhost:4030\n${FILLED}`));
		assert.deepEqual(refresh(3), [{ path: 'apps/api/.env', changed: true, foreign: [] }]);
		assert.equal(now(), at(OWN, 24030, `http://localhost:24030\n${FILLED}`));
	});
	test('and back; a second time changes nothing', () => {
		assert.equal(refresh(1)[0].changed, true);
		assert.equal(now(), at(OWN, 4030, `http://localhost:4030\n${FILLED}`));
		assert.equal(refresh(1)[0].changed, false);
	});
	test('from localhost to the tunnel', () => {
		file(at('http://localhost:14010', 14030, 'http://localhost:14030\n'));
		refresh(1);
		assert.equal(now(), at(OWN, 4030, 'http://localhost:4030\n'));
	});
	test('from an address of 0.4, whichever slot it had, or of the main checkout', () => ['pc', 'pc-2', 'pc-4'].forEach((device) => {
		file(at(`https://api.${device}.alice.dev.shop.example.com`, 14030, `http://localhost:14030\n${FILLED}`));
		assert.deepEqual(refresh(3), [{ path: 'apps/api/.env', changed: true, foreign: [] }]);
		assert.equal(now(), at(OWN, 24030, `http://localhost:24030\n${FILLED}`));
	}));
	test("the main checkout's public address is the same in every slot", () => {
		file(at('https://api.pc-2.alice.dev.shop.example.com', 14030, 'http://localhost:14030\n'));
		refresh(2, 'main');
		assert.equal(now(), at(MAIN, 14030, 'http://localhost:14030\n'));
	});
	test('an address that somebody typed stays, and its key is reported', () => {
		file(at('http://localhost:4010', 4030, 'postgres://staging.example.com\n'));
		assert.deepEqual(refresh(2), [{ path: 'apps/api/.env', changed: true, foreign: ['OWN'] }]);
		assert.match(now(), /DB=localhost:14030\nOWN=postgres:\/\/staging/);
	});
});

describe('slots in the config', () => {
	const refusals = {
		'a port that leaves the range': [{ apps: { api: { ports: [40000] } }, services: {} }, /apps\.api: port 40000 would be 70000 in slot 4, above 65535\..*set "slots" to 3/],
		'a port of one slot that is another in slot 1': [{ apps: { api: { ports: [4010], debugPorts: [24010] } }, services: {} }, /apps\.api: port 4010 is 24010 in slot 3/],
		'a port of a service that its container has in a later slot': [{ apps: { api: { ...API, ports: ['5000:14030'] } } }, /apps\.api: its container needs port 14030 twice/],
		'more slots than there are': [{ slots: 7 }, /slots: must be at most 6/],
		'an address in "env" that does not exist': [{ apps: { api: { env: { A: '${DEV_NOPE_URL}' } } }, services: {} }, /DEV_NOPE_URL/],
	};
	Object.entries(refusals).forEach(([name, [changes, message]]) => test(name, () => assert.throws(() => {
		const context = placedAt(read({ envTemplates: [], ...changes }), 1);
		composeDefinition(context, context.config.apps.api, 'serve', 'deps');
	}, message)));
	test('fewer slots make room for higher ports', () => assert.equal(read({ slots: 1, envTemplates: [], services: {}, apps: { api: { ports: [60000] } } }).config.slots, 1));
});
