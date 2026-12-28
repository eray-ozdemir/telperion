import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// Relative: plain `node -r @swc-node/register` does not apply tsconfig paths
import { parseReadme, type Readme, type Section } from '../../../../../apps/osw/kit/build/src/docs-model/readme';
import { headingId } from '../../../../../apps/osw/kit/docs/src/markdown/heading-id';
import type { DocsSite } from '../../src/model/site';
import { plainInline } from './readme-text';

/**
 * The runner-route and Switchyard READMEs link to each other, down to a heading. These readers
 * are shared by the generators of both sites, so each knows on which page of the other a heading is.
 */

export const pagePath = ({ basePath }: DocsSite, slug: string) => `${basePath}/${slug}`;

/** The `###` subsections of `site.split` sections as sections of their own, right after their parent */
function splitSubsections(sections: Section[], { split }: DocsSite): Section[] {
	return sections.flatMap((section) => {
		if (!split.includes(section.slug)) return [section];

		return section.body.split(/^### /m).map((chunk, index): Section => {
			const [titleLine, ...lines] = (index ? chunk : `${section.title}\n${chunk}`).split('\n');
			const title = titleLine.trim();
			const body = lines.join('\n').trim();
			const headings = [...body.matchAll(/^#### (.+)$/gm)].map(([, text]) => ({ id: headingId(text), text }));

			return { title, slug: headingId(title), body, headings };
		});
	});
}

/** The README of a site, one section per page */
export function readSite(site: DocsSite, workspaceRoot: string): Readme {
	const { intro, sections } = parseReadme(plainInline(readFileSync(join(workspaceRoot, site.root, 'README.md'), 'utf8').replace(/\r\n/g, '\n')));

	return { intro, sections: splitSubsections(sections, site) };
}

/** Section and heading ids of a site's README → docs routes */
export const anchorRoutes = (site: DocsSite, sections: Section[]): [string, string][] =>
	sections.flatMap(({ slug, headings }) => [
		[slug, pagePath(site, slug)] as [string, string],
		...headings.map(({ id }): [string, string] => [id, `${pagePath(site, slug)}#${id}`]),
	]);

/**
 * Links to the other site: `link` turns `../../<root>/README.md#id` into the anchor `#<name>:id`,
 * and `anchors` has the docs route of each, for the `LinkContext` of `rewriteMarkdown`. So a
 * heading that is gone is reported like any other link that does not resolve.
 */
export function siblingLinks(sibling: DocsSite, workspaceRoot: string): { anchors: [string, string][]; link: (markdown: string) => string } {
	const { sections } = readSite(sibling, workspaceRoot);
	const href = new RegExp(`\\]\\(\\.\\./\\.\\./${sibling.root}(?:/README\\.md)?(?:#([\\w-]+))?\\)`, 'g');

	return {
		anchors: [
			[`${sibling.name}:`, sibling.basePath],
			...anchorRoutes(sibling, sections).map(([id, route]): [string, string] => [`${sibling.name}:${id}`, route]),
		],
		link: (markdown) => markdown.replace(href, (_, id = '') => `](#${sibling.name}:${id})`),
	};
}
