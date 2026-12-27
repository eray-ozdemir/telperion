import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { serialize } from '../../cli/compose.mjs';
import { serializeResets } from '../../cli/confined-services.mjs';
import { infrastructureDefinition } from '../../cli/infrastructure.mjs';

const service = (name, ports, changes) => ({ name, ports, subdomains: [], checks: {}, ...changes });
const context = {
	root: '/x', image: 'image@sha256:1', checkout: 'a', projects: { apps: 'shop-a', infrastructure: 'shop-a-infra' },
	config: {
		name: 'shop', slot: 1, apps: { api: { name: 'api', ports: [], subdomains: [], uses: ['db'] } },
		services: { db: service('db', [{ host: 4030, container: 5432 }], { egress: 'none' }), mail: service('mail', [{ host: 4025, container: 25 }]) },
	},
};
const composed = (changes = {}, others = {}) => ({ services: { db: { networks: { back: { aliases: ['data'] } }, restart: 'unless-stopped', ...changes }, mail: { networks: { back: null } }, ...others } });

describe('a service without a way out', () => {
	const { services } = infrastructureDefinition(context, composed());
	test('has the network of a container with the firewall, and starts after it', () => {
		assert.equal(services.db.network_mode, 'service:db-net');
		assert.deepEqual(services.db.depends_on, { 'db-net': { condition: 'service_healthy', restart: true } });
		assert.deepEqual([services['db-net'].image, services['db-net'].environment, services['db-net'].cap_add, services['db-net'].restart], ['image@sha256:1', { EGRESS: 'none' }, ['NET_ADMIN'], 'unless-stopped']);
	});
	test('is reached as before: its ports, its names and the apps that use it are at that container', () => {
		assert.deepEqual(services['db-net'].ports, ['127.0.0.1:4030:5432']);
		assert.deepEqual(services['db-net'].networks, { back: { aliases: ['data', 'db'] }, 'app-api': { aliases: ['db'] } });
		assert.equal(services.db.ports, undefined);
	});
	test('the container holds the slot like the others, and the rest of the file is as it was', () => {
		assert.equal(services['db-net'].labels['dev.telperion.part'], 'infrastructure');
		assert.deepEqual([services.mail.network_mode, services.mail.networks], [undefined, { back: { aliases: ['mail'] } }]);
	});
	test('its networks in the file are taken away with a YAML tag', () => assert.match(serializeResets(serialize({ services })), /"db":\{[^}]*\},"network_mode":"service:db-net","networks":!reset null,/));

	const refusals = {
		'a firewall of the file': [composed({}, { 'db-net': { networks: { back: null } } }), /services\.db\.egress: the infrastructure file has a service "db-net"/],
		'a network of another service': [composed({ network_mode: 'service:mail', networks: undefined }), /has "network_mode: service:mail" for it/],
		'a service that shares its network': [composed({}, { exporter: { network_mode: 'service:db' } }), /"exporter" shares its network/],
		'what Docker refuses': [composed({ hostname: 'db', extra_hosts: ['x:1.1.1.1'], dns: [] }), /"hostname".*\n.*"extra_hosts"(?!.*"dns")/],
	};
	Object.entries(refusals).forEach(([name, [file, message]]) => test(`refuses ${name}`, () => assert.throws(() => infrastructureDefinition(context, file), message)));
	test('a service that the file does not have is named', () => assert.throws(() => infrastructureDefinition(context, { services: {} }), /the infrastructure file has no service "db"/));
});
