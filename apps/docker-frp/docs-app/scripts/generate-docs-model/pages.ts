import type { NavGroup, Page } from '../../src/model/types';
import { BASE_PATH } from '../../src/Docs/base-path';
import { exampleId } from '../../src/model/ids';
import { rewriteMarkdown, summaryOf, type LinkContext, type Section } from '../../../../../apps/osw/kit/build/src/docs-model/readme';

/** The page of the files in `examples/`; it has no README section */
const EXAMPLES: Page = {
	slug: 'examples',
	title: 'Examples',
	kind: 'examples',
	markdown: `Files to start from. The [Quick start](${BASE_PATH}/quick-start) shows how they are used.`,
	summary: 'Files to start from.',
};
/** README sections listed under Reference; the others are the guide */
const REFERENCE = ['environment-variables'];

export const pagePath = (slug: string) => `${BASE_PATH}/${slug}`;

/** A file below `examples/` on the examples page, or the page itself for `''` */
export const exampleRoute = (file: string) => (file ? `${pagePath(EXAMPLES.slug)}#${exampleId(file)}` : pagePath(EXAMPLES.slug));

/** Section and subsection anchors of the README → docs routes */
export function anchorRoutes(sections: Section[]): Map<string, string> {
	return new Map(
		sections.flatMap(({ slug, headings }) => [[slug, pagePath(slug)] as const, ...headings.map(({ id }) => [id, `${pagePath(slug)}#${id}`] as const)]),
	);
}

/** One page per README section plus the examples, and the sidebar groups */
export function buildPages(sections: Section[], links: LinkContext): { pages: Page[]; nav: NavGroup[] } {
	const readmePages = sections.map(({ slug, title, body }): Page => {
		const markdown = rewriteMarkdown(body, links);

		return { slug, title, kind: 'guide', markdown, summary: summaryOf(markdown) };
	});

	return {
		pages: [...readmePages, EXAMPLES],
		nav: [
			{ title: 'Guide', slugs: readmePages.map(({ slug }) => slug).filter((slug) => !REFERENCE.includes(slug)) },
			{ title: 'Reference', slugs: REFERENCE },
			{ title: 'Examples', slugs: [EXAMPLES.slug] },
		],
	};
}
