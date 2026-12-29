import type { Example } from '../../src/model/types';
import { examples } from '../../../../../apps/osw/kit/build/src/docs-model/examples';

/** The files the README links without describing them in a table */
const DESCRIPTIONS: [string, string][] = [
	['compose.yml', 'the server behind Caddy'],
	['Caddyfile', 'HTTPS for the UI and for the agents; port 7802 is not published'],
	['switchyard.yaml', 'the config file, with two machines and a router'],
	['.env.example', 'the secrets, to copy to `.env`'],
	['agent/groups.yaml', 'what a machine offers'],
];
/** Files the kit's reader shows as plain text */
const LANGUAGES: Record<string, string> = { plist: 'xml', ps1: 'powershell', service: 'ini' };

/**
 * Every file of `examples/`: the server's, then the agent's, which the README lists by system
 * (`| Linux | [\`switchyard-agent.service\`](examples/agent/…) (systemd) |`).
 */
export function exampleFiles(examplesRoot: string, agentRows: string[][], problems: string[]): Example[] {
	const server = DESCRIPTIONS.map(([path, description]) => [`[${path}](examples/${path})`, description]);
	const agent = agentRows.map(([system = '', link = '']) => [link, `the agent on ${system}`]);

	return examples(examplesRoot, [...server, ...agent], problems).map((example) => ({
		...example,
		language: LANGUAGES[example.path.split('.').pop() ?? ''] ?? example.language,
	}));
}
