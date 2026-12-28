import { rewriteMarkdown, summaryOf, type LinkContext, type Section } from '../../../../../apps/osw/kit/build/src/docs-model/readme';
import { aroundFirstTable } from '../../../../../actions/runner-route/docs-app/scripts/generate-docs-model/readme-text';
import { BASE_PATH } from '../../src/Docs/base-path';
import { exampleId } from '../../src/model/ids';
import type { NavGroup, Page, PageKind } from '../../src/model/types';

/** README sections whose first table is replaced by a reference generated from Go */
const GENERATED_TABLES: Record<string, PageKind> = {
	settings: 'server-settings',
	agent: 'agent-settings',
	config: 'config-file',
	'what-a-machine-offers': 'groups-file',
};
/** Page titles that differ from the README heading, which is read below its parent's there */
const TITLES: Record<string, string> = {
	config: 'Config file',
	use: 'The Use page',
	settings: 'Server settings',
	'runner-route': 'Routing with runner-route',
	decisions: 'Reported decisions',
};
/** Summaries of pages that begin with a table or an example */
const SUMMARIES: Record<string, string> = {
	'try-it': 'Demo mode in one command, with made-up machines and jobs.',
	server: 'The three ports of the server, who may reach them, and an example behind Caddy.',
	config: 'The YAML file with the machines, their labels and tokens, and the GitHub accounts to read.',
	settings: "The server's environment variables, with their defaults, and the backup.",
	agent: 'The program on each machine: its settings, and how to install it on Linux, macOS and Windows.',
	'runner-route': "How to point the action's targets at Switchyard, and what a status answers.",
	use: 'How well the machines were used over 1, 7 or 30 days, and how the jobs fared.',
	'while-switchyard-is-down': 'How jobs are still routed when the server does not answer.',
	decisions: 'How the panel gets to show what runner-route decided, and why.',
	'estimated-finish-times': 'When each machine would finish a job, and how to let runner-route use it.',
	metrics: 'What GET /metrics serves to Prometheus, with alert rules to start from.',
	'upgrading-to-05': 'What to do when updating from 0.4.',
	'upgrading-to-04': 'What to do when updating from 0.3.',
	'upgrading-to-03': 'What to do when updating from 0.2.',
};
/** Reference pages with no README section: the body comes from Go, the intro is written here */
const EXTRA_PAGES: Omit<Page, 'summary'>[] = [
	{
		slug: 'http-api',
		title: 'HTTP API',
		kind: 'http-api',
		markdown: `The routes of the server's three ports. A body is JSON, and so is an error: \`{"error": "…"}\`. Which port may be reached from where: [Server](${BASE_PATH}/server).`,
		after: '',
	},
	{
		slug: 'cli',
		title: 'Command line',
		kind: 'cli',
		markdown: `Two programs, both in the image. \`switchyard\` without a command starts the server; run its other commands in the server's container, e.g. \`docker exec switchyard switchyard version\`. Both read their settings from the environment: the [server's](${BASE_PATH}/settings) and the [agent's](${BASE_PATH}/agent).`,
		after: '',
	},
	{
		slug: 'examples',
		title: 'Examples',
		kind: 'examples',
		markdown: `Files to start from: the [server](${BASE_PATH}/server) behind Caddy, and the [agent](${BASE_PATH}/agent) for each system.`,
		after: '',
	},
];
/** Sidebar groups; README sections that are in none are guides */
const ROUTING = ['runner-route', 'while-switchyard-is-down', 'decisions', 'estimated-finish-times'];
const REFERENCE = ['config', 'settings', 'http-api', 'cli', 'metrics'];

/** A file below `examples/` on the examples page, or the page itself for `''` */
export const exampleRoute = (file: string) => `${BASE_PATH}/examples${file && `#${exampleId(file)}`}`;

/** One page per README section plus the generated references, and the sidebar groups */
export function buildPages(sections: Section[], links: LinkContext, prepare: (markdown: string) => string): { pages: Page[]; nav: NavGroup[] } {
	const toDocs = (markdown: string) => rewriteMarkdown(prepare(markdown), links);
	const readmePages = sections.map(({ slug, title, body }): Page => {
		const kind = GENERATED_TABLES[slug] ?? 'guide';
		const { before, after } = kind === 'guide' ? { before: body, after: '' } : aroundFirstTable(body);
		const markdown = toDocs(before);

		return { slug, title: TITLES[slug] ?? title, kind, markdown, after: toDocs(after), summary: SUMMARIES[slug] ?? summaryOf(markdown) };
	});
	const slugs = readmePages.map((page) => page.slug);
	const upgrading = slugs.filter((slug) => slug.startsWith('upgrading-'));
	const grouped = new Set([...ROUTING, ...REFERENCE, ...upgrading]);

	return {
		pages: [...readmePages, ...EXTRA_PAGES.map((page) => ({ ...page, summary: summaryOf(page.markdown) }))],
		nav: [
			{ title: 'Guide', slugs: slugs.filter((slug) => !grouped.has(slug)) },
			{ title: 'Routing jobs', slugs: ROUTING },
			{ title: 'Reference', slugs: REFERENCE },
			{ title: 'Examples', slugs: ['examples'] },
			{ title: 'Upgrading', slugs: upgrading },
		],
	};
}
