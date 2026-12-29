export type SassKind = 'mixin' | 'function' | 'variable';

export interface SassParam {
	name: string;
	/** The default in the signature, `undefined` for a required parameter */
	default?: string;
	/** From the `@param` tag, when there is one */
	type?: string;
	description?: string;
}

/** One public mixin, function or variable of a stylesheet, with its `///` doc comment */
export interface SassItem {
	kind: SassKind;
	/** Without the `$` of a variable */
	name: string;
	signature: string;
	/** Markdown above the `@param` tags */
	description: string;
	params: SassParam[];
}

/** A top-level declaration that is not private (`-name`), with the doc comment right above it, if any */
const DECLARATION = /((?:^\/\/\/.*\n)*)^(@mixin |@function |\$)(?!-)([\w-]+)(.*)$/gm;
/** `{Color} $black - The dark end` of a `@param` tag; groups: type, name, description */
const PARAM = /^\{(.+?)\}\s+\$([\w-]+)(?:\s+-\s+([\s\S]+))?$/;
const KINDS: Record<string, SassKind> = { '@mixin ': 'mixin', '@function ': 'function', $: 'variable' };

/** The parameters of `($black: #000000, $white: #ffffff)`; the defaults hold no commas */
function signatureParams(signature: string): SassParam[] {
	const list = /\((.*)\)/.exec(signature)?.[1] ?? '';

	return [...list.matchAll(/\$([\w-]+)(?::\s*([^,]+))?/g)]
		.filter(({ index }) => index === 0 || list.slice(0, index).endsWith(', '))
		.map(([, name, value]) => ({ name, default: value?.trim() }));
}

/** Every public mixin, function and variable of a stylesheet, in source order */
export function parseSass(source: string): SassItem[] {
	return [...source.replace(/\r\n/g, '\n').matchAll(DECLARATION)].map(([, comment, keyword, name, rest]) => {
		const [description, ...tags] = comment.replace(/^\/\/\/ ?/gm, '').split(/^@param /m);
		const documented = new Map(
			tags.map((tag) => PARAM.exec(tag.trim())).flatMap((match) => (match ? [[match[2], { type: match[1], description: match[3]?.replace(/\s+/g, ' ') }] as const] : [])),
		);
		const signature = `${keyword}${name}${rest}`.replace(/\s*\{$/, '');
		const kind = KINDS[keyword];

		return {
			kind,
			name,
			signature,
			description: description.trim(),
			params: kind === 'variable' ? [] : signatureParams(signature).map((param) => ({ ...param, ...documented.get(param.name) })),
		};
	});
}
