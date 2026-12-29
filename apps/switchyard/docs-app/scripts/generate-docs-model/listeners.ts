import type { Listener } from '../../src/model/types';
import { BASE_PATH } from '../../src/Docs/base-path';
import { ApiReader } from './api-routes';

/** Routes whose handler is written in place or belongs to go-kit, so has no doc comment to read */
const TEXTS: Record<string, string> = {
	'GET /healthz': 'Answers as long as the server can take reports and answer `runner-route`, also when its history cannot be written.',
	'GET /metrics': `The [metrics](${BASE_PATH}/metrics), in the Prometheus text format.`,
	'GET /status/{file}': `The status of the machine \`<machine>.json\` names, [as \`runner-route\` reads it](${BASE_PATH}/runner-route).`,
	'GET /api/machines': 'What the first page shows: the machines and, with a `github` section in the config, the unfinished jobs.',
	'GET /api/version': "The server's version, whether it runs in demo mode, and whether it reads jobs.",
	'GET /api/session': 'Whether the request is logged in.',
	'POST /api/logout': 'Ends the session.',
};

/** The HTTP API by port, from the three constructors in `internal/api` */
export function listeners(libRoot: string, problems: string[]): Listener[] {
	const reader = new ApiReader(libRoot, TEXTS, problems);

	return [
		reader.listener('NewAgents', { name: 'Agents', port: 7800, access: "Needs a machine's token: `Authorization: Bearer <token>`. The token also says which machine is reporting." }),
		reader.listener('NewAdmin', {
			name: 'Admin',
			port: 7801,
			access: 'The API of the UI. Needs the session cookie of a login, or HTTP Basic with the admin password; only the session routes answer without.',
		}),
		reader.listener('NewInternal', { name: 'Internal', port: 7802, access: '**No login, so never publish this port.** Never answered from the database.' }),
	];
}
