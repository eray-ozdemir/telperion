/**
 * Shape of `generated/docs-model.json`, written by `scripts/generate-docs-model` from the README,
 * the CLI, the JSON schema and the bootstrap file. React-free: the generator imports it.
 */

/** What a page shows below its README prose */
export type PageKind = 'guide' | 'cli' | 'config' | 'bootstrap';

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

/** One command of the CLI's usage text */
export interface CliCommand {
	name: string;
	/** e.g. `run <app> [script]` */
	synopsis: string;
	summary: string;
}

export interface ConfigField {
	key: string;
	/** Inline markdown, e.g. `list of [ports](#type-port)` */
	type: string;
	required: boolean;
	description: string;
}

/** One object of `dev-containers.json` */
export interface ConfigObject {
	/** Where it sits in the file: `''` for the top level, `tunnel`, `apps.<app>` */
	path: string;
	description: string;
	fields: ConfigField[];
}

/** A kind of value that several keys take */
export interface ConfigValueType {
	name: string;
	description: string;
	/** Regular expression the value must match */
	pattern: string;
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
	cli: CliCommand[];
	config: { objects: ConfigObject[]; valueTypes: ConfigValueType[] };
	/** Source of `bootstrap/dev.mjs` */
	bootstrap: string;
}
