/**
 * Shape of `charts-model.json`, generated from the Custom Elements Manifest and the pages in
 * `content/` by `scripts/generate-docs-model`. Shared by the generator, the sitemap and the UI.
 */

/** One name of an element's API: an attribute, a property or a CSS custom property */
export interface ApiEntry {
	name: string;
	type?: string;
	default?: string;
	description?: string;
	readonly?: boolean;
}

/** One custom element */
export interface ElementDoc {
	tagName: string;
	className: string;
	description: string;
	sourcePath: string;
	attributes: ApiEntry[];
	/** Properties without an attribute of the same meaning: the JavaScript-only API */
	properties: ApiEntry[];
	events: ApiEntry[];
	cssProperties: ApiEntry[];
}

/** A part of a page: prose, or an example that runs and can be edited (a ` ```html live ` fence) */
export type Segment = { type: 'markdown'; source: string } | { type: 'example'; html: string };

/** A page written in `content/` */
export interface PageDoc {
	id: string;
	title: string;
	/** The page's first paragraph */
	summary: string;
	segments: Segment[];
}

/** One kind of chart */
export interface ChartDoc extends PageDoc {
	importPath: string;
	sourcePath: string;
	/** The chart first, then the children it reads */
	elements: ElementDoc[];
}

export interface ChartsModel {
	packageName: string;
	version: string;
	charts: ChartDoc[];
	guides: PageDoc[];
}
