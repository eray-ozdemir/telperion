import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MANIFEST_PATH, WORKSPACE_ROOT } from './config';

/**
 * The parts of the Custom Elements Manifest schema (v2) the generator reads.
 * See https://github.com/webcomponents/custom-elements-manifest/blob/main/schema.d.ts
 */
export interface CemNamed {
	name: string;
	description?: string;
	summary?: string;
	default?: string;
	type?: { text: string };
}

export interface CemAttribute extends CemNamed {
	fieldName?: string;
}

export interface CemMember extends CemNamed {
	kind: 'field' | 'method';
	static?: boolean;
	readonly?: boolean;
	privacy?: 'public' | 'private' | 'protected';
	attribute?: string;
}

export interface CemDeclaration extends CemNamed {
	kind: string;
	tagName?: string;
	customElement?: boolean;
	superclass?: { name: string };
	attributes?: CemAttribute[];
	members?: CemMember[];
	events?: CemNamed[];
	cssProperties?: CemNamed[];
}

interface CemPackage {
	modules: { path: string; declarations?: CemDeclaration[] }[];
}

/** A custom element with the module it is declared in */
export interface ManifestElement {
	path: string;
	declaration: CemDeclaration;
}

/** Every custom element of the library */
export function readElements(): ManifestElement[] {
	const manifest = JSON.parse(readFileSync(join(WORKSPACE_ROOT, MANIFEST_PATH), 'utf8')) as CemPackage;

	return manifest.modules.flatMap(({ path, declarations = [] }) =>
		declarations.filter(({ customElement, tagName }) => customElement && tagName).map((declaration) => ({ path, declaration })),
	);
}
