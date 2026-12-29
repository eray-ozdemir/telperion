import type { Field } from '../../src/model/types';
import { docMarkdown, structBody, typeDoc, type GoPackage } from '../../../../../apps/osw/kit/build/src/docs-model/go-source';

/** Go scalars as YAML and JSON name them */
const SCALARS: Record<string, string> = { string: 'string', bool: 'boolean', int: 'number', int64: 'number', float64: 'number' };
/** `Name Type `json:"key,omitempty"` // comment`; groups: name, type, key, comment */
const FIELD = /^\s*(\w+)\s+(\S+)\s+`(?:yaml|json):"([^",]+)[^"]*"`(?:\s*\/\/\s*(.*))?$/;
const COMMENT = /^\s*\/\/ ?(.*)$/;

interface GoField {
	name: string;
	type: string;
	key: string;
	comment: string;
}

/** The tagged fields of a struct's body, with the comment above or behind each */
function goFields(body: string): GoField[] {
	const { fields } = body.split('\n').reduce<{ fields: GoField[]; above: string[] }>(
		({ fields, above }, line) => {
			const [, note] = COMMENT.exec(line) ?? [];
			const [, name, type, key, behind] = FIELD.exec(line) ?? [];

			if (note !== undefined) return { fields, above: [...above, note] };

			return { fields: name ? [...fields, { name, type, key, comment: behind ?? docMarkdown(above) }] : fields, above: [] };
		},
		{ fields: [], above: [] },
	);

	return fields;
}

/** The strings of a constant (`Shadow = "shadow"`) or a list (`kinds = []string{"idle", …}`) of the package */
function stringsOf({ source }: GoPackage, name: string): string[] {
	const [, value = ''] = new RegExp(`^\\s*(?:const |var )?${name}\\s+=\\s+(".*?"|\\[\\]string\\{.*\\})`, 'm').exec(source) ?? [];

	return [...value.matchAll(/"([^"]*)"/g)].map(([, text]) => text);
}

/** `see kinds`, `Shadow or On` → the values of these Go names; any other comment as it is */
function withValues(pkg: GoPackage, comment: string): string {
	const names = /^(?:see )?(\w+(?: or \w+)*)$/.exec(comment)?.[1].split(' or ') ?? [];
	const values = names.flatMap((name) => stringsOf(pkg, name));

	return values.length ? values.map((value) => `\`${value}\``).join(', ') : comment;
}

/** A Go comment for people who see the keys: no leading name, keys for Go names, no `nil` */
function describe(comment: string, name: string, siblings: GoField[]): string {
	const text = comment.replace(new RegExp(`^${name}(?::| is| are) `), '').replace(/\bnil\b/g, 'absent');
	const keys = siblings.reduce((result, field) => result.replace(new RegExp(`(?<![\\w\`"])${field.name}(?![\\w\`"])`, 'g'), `\`${field.key}\``), text);

	// `owner/name` is a form, not a sentence
	return /^\w+\/\w+$/.test(keys) ? `\`${keys}\`` : keys.charAt(0).toUpperCase() + keys.slice(1);
}

interface FieldShape {
	/** Path of the field itself, with `[]` or `.<name>` for what it holds */
	path: string;
	/** Name of the Go type it holds */
	of: string;
	type: (of: string) => string;
}

/** `[]Group` → a list, `map[string]groupFile` → a mapping, anything else one value */
function shapeOf({ key, type }: GoField, prefix: string): FieldShape {
	const path = `${prefix}${key}`;
	const [, list, map, of] = /^\*?(\[\])?(map\[string\])?\*?(\w+)$/.exec(type) ?? [];

	if (list) return { path: `${path}[]`, of, type: (name) => `list of ${name}s` };

	if (map) return { path: `${path}.<name>`, of, type: (name) => `mapping of ${name}s` };

	return { path, of: of ?? type, type: (name) => name };
}

/** The fields of a struct's body and, below each, of the structs it holds */
export function fieldsOf(pkg: GoPackage, body: string, problems: string[], prefix = ''): Field[] {
	const fields = goFields(body);

	return fields.flatMap((field) => {
		const shape = shapeOf(field, prefix);
		const nested = structBody(pkg, shape.of);
		const alias = new RegExp(`^type ${shape.of} (\\w+)$`, 'm').exec(pkg.source)?.[1] ?? shape.of;
		const scalar = nested === undefined ? SCALARS[alias] : 'object';

		if (!scalar) problems.push(`${pkg.dir}: type ${field.type} of ${field.name} is not understood`);

		const own = describe(withValues(pkg, field.comment), field.name, fields);
		const inherited = nested === undefined ? '' : describe(docMarkdown(typeDoc(pkg, shape.of) ?? []), shape.of, goFields(nested));
		// A list of scalars has no fields of its own, so its path needs no `[]`
		const path = nested === undefined ? `${prefix}${field.key}` : shape.path;

		return [
			{ paths: [path], type: shape.type(scalar ?? field.type), description: own || inherited },
			...(nested === undefined ? [] : fieldsOf(pkg, nested, problems, `${path}.`)),
		];
	});
}

/** The fields of the struct `name`, flat, with full paths */
export function structFields(pkg: GoPackage, name: string, problems: string[]): Field[] {
	const body = structBody(pkg, name);

	if (body === undefined) problems.push(`${pkg.dir}: struct ${name} not found`);

	return fieldsOf(pkg, body ?? '', problems);
}
