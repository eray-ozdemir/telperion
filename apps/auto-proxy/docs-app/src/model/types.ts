/**
 * Shape of `generated/docs-model.json`, written by `scripts/generate-docs-model` from the
 * README and `examples/`. React-free: the generator imports it.
 */

/** How a page's body is rendered: README prose, or the files of `examples/` */
export type PageKind = 'guide' | 'examples';

export interface Page {
	/** URL segment below the base path */
	slug: string;
	title: string;
	kind: PageKind;
	/** First sentence of the page, for cards and the meta description */
	summary: string;
	/** Prose shown above (or as) the page body; links already point at docs routes */
	markdown: string;
}

export interface NavGroup {
	title: string;
	slugs: string[];
}

export interface Example {
	/** Path below `examples/` */
	path: string;
	language: string;
	code: string;
	/** From the README's Quick start table */
	description: string;
}

export interface DocsModel {
	name: string;
	/** GHCR image, `owner/name` */
	image: string;
	version: string;
	/** README text above the first section, as markdown */
	intro: string;
	pages: Page[];
	nav: NavGroup[];
	examples: Example[];
}
