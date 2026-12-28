import type { NavGroup, Page, PageKind } from '../../src/model/types';
import { BASE_PATH } from '../../src/Docs/base-path';
import { rewriteMarkdown, summaryOf, withoutFirstTable, type LinkContext, type Section } from '../../../../../apps/osw/kit/build/src/docs-model/readme';
import { boldAroundCode } from './readme-sections';

const withoutFirstFence = (markdown: string) => markdown.replace(/^```[\s\S]*?^```\n*/m, '');
/** README sections whose list is replaced by a generated reference */
const GENERATED: Record<string, { kind: PageKind; prose: (body: string) => string; summary: string }> = {
	commands: { kind: 'cli', prose: withoutFirstFence, summary: 'Every command of the CLI: run apps, infrastructure and the tunnel, and look at what runs.' },
	configuration: { kind: 'config', prose: withoutFirstTable, summary: 'Every key of dev-containers.json, with its type and default.' },
};
/** The file each project copies; it has no README section */
const BOOTSTRAP: Page = {
	slug: 'bootstrap-file',
	title: 'Bootstrap file',
	kind: 'bootstrap',
	markdown: `The file that starts the CLI. Copy it into the project, for example as \`.workspace/dev.mjs\`, and fill in \`IMAGE\` with the line from the release's summary. The other steps are in [Setting up a project](${BASE_PATH}/setting-up-a-project).`,
	summary: 'The file that starts the CLI, to copy into the project.',
};
const REFERENCE = ['commands', 'configuration', BOOTSTRAP.slug];
const BACKGROUND = ['how-it-works', 'isolation'];
const isUpgrade = (slug: string) => slug.startsWith('from-');

export const pagePath = (slug: string) => `${BASE_PATH}/${slug}`;

/** Anchors of the README, and `#bootstrap-file`, → docs routes */
export function anchorRoutes(sections: Section[]): Map<string, string> {
	return new Map([
		[BOOTSTRAP.slug, pagePath(BOOTSTRAP.slug)] as const,
		...sections.flatMap(({ slug, headings }) => [[slug, pagePath(slug)] as const, ...headings.map(({ id }) => [id, `${pagePath(slug)}#${id}`] as const)]),
	]);
}

/** One page per README section plus the bootstrap file, and the sidebar groups */
export function buildPages(sections: Section[], links: LinkContext): { pages: Page[]; nav: NavGroup[] } {
	const readmePages = sections.map(({ slug, title, body }): Page => {
		const { kind, prose, summary } = GENERATED[slug] ?? { kind: 'guide', prose: (text: string) => text, summary: '' };
		const markdown = boldAroundCode(rewriteMarkdown(prose(body), links));

		return { slug, title, kind, markdown, summary: summary || summaryOf(markdown) };
	});
	const others = readmePages.map(({ slug }) => slug).filter((slug) => ![...REFERENCE, ...BACKGROUND].includes(slug));

	return {
		pages: [...readmePages, BOOTSTRAP],
		nav: [
			{ title: 'Guide', slugs: others.filter((slug) => !isUpgrade(slug)) },
			{ title: 'Reference', slugs: REFERENCE },
			{ title: 'Background', slugs: BACKGROUND },
			{ title: 'Upgrading', slugs: others.filter(isUpgrade) },
		],
	};
}
