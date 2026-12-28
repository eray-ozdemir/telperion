/**
 * Shape of `generated/docs-model.json`, written by `scripts/generate-docs-model` from the
 * README and `action.yml`. React-free: the generator imports it.
 */

/** How a page's body is rendered: README prose, or with a table generated from `action.yml` */
export type PageKind = 'guide' | 'inputs' | 'outputs';

export interface Page {
	/** URL segment below the base path */
	slug: string;
	title: string;
	kind: PageKind;
	/** First sentence of the page, for cards and the meta description */
	summary: string;
	/** README prose; links already point at docs routes */
	markdown: string;
	/** README prose below the generated table; empty for guides */
	after: string;
}

export interface NavGroup {
	title: string;
	slugs: string[];
}

export interface ActionInput {
	name: string;
	description: string;
	required: boolean;
	/** `undefined` when it is empty */
	default?: string;
	/** What to use instead, when the input is deprecated */
	deprecated?: string;
}

export interface ActionOutput {
	name: string;
	description: string;
}

export interface DocsModel {
	name: string;
	/** What a workflow puts after `uses:`, with the version */
	uses: string;
	version: string;
	/** README text above the first section, as markdown */
	intro: string;
	pages: Page[];
	nav: NavGroup[];
	inputs: ActionInput[];
	outputs: ActionOutput[];
}
