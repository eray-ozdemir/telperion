/**
 * Shape of `generated/docs-model.json`, written by `scripts/generate-docs-model` from the
 * README, the Go sources, the Dockerfile and `examples/`. React-free: the generator imports it.
 */

/** How a page's body is rendered: README prose, or prose with a reference generated from Go */
export type PageKind = 'guide' | 'server-settings' | 'agent-settings' | 'config-file' | 'groups-file' | 'http-api' | 'cli' | 'examples';

export interface Page {
	/** URL segment below the base path */
	slug: string;
	title: string;
	kind: PageKind;
	/** First sentence of the page, for cards and the meta description */
	summary: string;
	/** Prose above the reference, or the whole guide; links already point at docs routes */
	markdown: string;
	/** Prose below the reference; empty for guides */
	after: string;
}

export interface NavGroup {
	title: string;
	slugs: string[];
}

/** One environment variable of the server or the agent */
export interface EnvVar {
	name: string;
	/** Default from the Go source or the Dockerfile; `undefined` when there is none */
	default?: string;
	required: boolean;
	/** `NAME_FILE` reads the value from a file (Docker secrets) */
	fileVariant: boolean;
	/** From the README */
	description: string;
}

/** One key, or alternatives with one meaning, of a YAML file or a JSON body */
export interface Field {
	/** Full paths, e.g. `machines.<name>.labels` or `groups[].offers` */
	paths: string[];
	/** e.g. `string`, `list of strings` */
	type: string;
	description: string;
}

export interface ApiRoute {
	method: 'GET' | 'POST';
	path: string;
	description: string;
	/** Query parameters the handler reads */
	query: string[];
	/** Fields of the JSON body the handler reads */
	body: Field[];
	/** Status codes the handler answers with, the successful one first */
	statuses: number[];
	/** Only there when the config has a `github` section */
	needsGitHub: boolean;
}

/** The routes of one of the server's three ports */
export interface Listener {
	name: string;
	port: number;
	/** Who may call it, as markdown */
	access: string;
	routes: ApiRoute[];
}

export interface CliCommand {
	/** As in the usage text, e.g. `backup FILE|-`; `''` for the program without a command */
	synopsis: string;
	/** One line from the usage text */
	summary: string;
	/** Doc comment of the command's Go function */
	details: string;
}

export interface Program {
	/** The binary, e.g. `switchyard-agent` */
	name: string;
	commands: CliCommand[];
}

export interface Example {
	/** Path below `examples/` */
	path: string;
	language: string;
	code: string;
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
	serverEnv: EnvVar[];
	agentEnv: EnvVar[];
	configFile: Field[];
	groupsFile: Field[];
	api: Listener[];
	programs: Program[];
	examples: Example[];
}
