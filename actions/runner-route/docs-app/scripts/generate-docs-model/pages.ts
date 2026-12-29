import { rewriteMarkdown, summaryOf, type LinkContext, type Section } from '../../../../../apps/osw/kit/build/src/docs-model/readme';
import type { NavGroup, Page, PageKind } from '../../src/model/types';
import { aroundFirstTable } from './readme-text';

/** README sections whose table is replaced by one generated from `action.yml` */
const GENERATED_TABLES: Record<string, PageKind> = { inputs: 'inputs', outputs: 'outputs' };
/** Page titles that differ from the README heading, which is read below its parent's there */
const TITLES: Record<string, string> = { config: 'Config file', 'a-status-endpoint': 'Status endpoint' };
/** Summaries of pages that begin with a table or an example */
const SUMMARIES: Record<string, string> = {
	inputs: "The action's inputs, with their defaults.",
	outputs: "The action's outputs: where the later job runs, and why.",
	config: 'The JSON file on the route runner: the machines, the profiles and the rules.',
	'the-decision': 'Which runner wins: the states of a group, and the order in which candidates are tried.',
	'where-offers-come-from': 'Where the action reads what each group of runners offers, and which source wins.',
	'upgrading-from-14': 'What changes from 1.4 to 1.5.',
	'upgrading-from-13': 'What changes from 1.3 to 1.4.',
	owners: 'What the action reads for an organization and for a personal account, and the token permissions it needs.',
	releases: 'How releases are tagged, and which version to pin.',
};
/** Sidebar groups; README sections that are in none are guides */
const DECISION = ['the-decision', 'where-offers-come-from', 'the-hosted-quota', 'estimated-finish-times', 'reporting-the-decision'];
const REFERENCE = ['inputs', 'outputs', 'config'];

/** One page per README section, and the sidebar groups */
export function buildPages(sections: Section[], links: LinkContext, prepare: (markdown: string) => string): { pages: Page[]; nav: NavGroup[] } {
	const toDocs = (markdown: string) => rewriteMarkdown(prepare(markdown), links);
	const pages = sections.map(({ slug, title, body }): Page => {
		const kind = GENERATED_TABLES[slug] ?? 'guide';
		const { before, after } = kind === 'guide' ? { before: body, after: '' } : aroundFirstTable(body);
		const markdown = toDocs(before);

		return { slug, title: TITLES[slug] ?? title, kind, markdown, after: toDocs(after), summary: SUMMARIES[slug] ?? summaryOf(markdown) };
	});
	const slugs = pages.map((page) => page.slug);
	const upgrading = slugs.filter((slug) => slug.startsWith('upgrading-'));
	const grouped = new Set([...DECISION, ...REFERENCE, ...upgrading]);

	return {
		pages,
		nav: [
			{ title: 'Guide', slugs: slugs.filter((slug) => !grouped.has(slug)) },
			{ title: 'How it decides', slugs: DECISION },
			{ title: 'Reference', slugs: REFERENCE },
			{ title: 'Upgrading', slugs: upgrading },
		],
	};
}
