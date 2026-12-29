import type { ActionInput, ActionOutput } from '../../src/model/types';

/**
 * Just enough YAML for an `action.yml`: `inputs` and `outputs` are mappings of names to
 * mappings of scalars, plain, quoted or folded (`>-`). `checkAgainst` compares the result with
 * the README, so a form this does not understand is reported rather than lost.
 */

type Entry = Record<string, string>;

const unquote = (scalar: string) => scalar.replace(/^(['"])(.*)\1$/, '$2');
/** The indented lines below the top-level `key:` */
const blockOf = (yaml: string, key: string) => new RegExp(`^${key}:\\n((?:(?: .*)?\\n)*)`, 'm').exec(yaml)?.[1] ?? '';

function entries(yaml: string, key: string): [string, Entry][] {
	return blockOf(yaml, key)
		.split(/^ {2}(?=\S)/m)
		.slice(1)
		.map((chunk) => {
			const [, name, body] = /^([\w-]+):\n([\s\S]*)$/.exec(chunk) ?? [];
			const fields = (body ?? '')
				.split(/^ {4}(?=\S)/m)
				.slice(1)
				.map((field): [string, string] => {
					const [, fieldName, value] = /^(\w+):\s*(?:>-\n)?([\s\S]*)$/.exec(field) ?? [];

					return [fieldName, unquote((value ?? '').replace(/\s+/g, ' ').trim())];
				});

			return [name, Object.fromEntries(fields)];
		});
}

export const actionInputs = (yaml: string): ActionInput[] =>
	entries(yaml, 'inputs').map(([name, { description, required, default: value, deprecationMessage }]) => ({
		name,
		description,
		required: required === 'true',
		default: value || undefined,
		deprecated: deprecationMessage,
	}));

export const actionOutputs = (yaml: string): ActionOutput[] => entries(yaml, 'outputs').map(([name, { description }]) => ({ name, description }));

const uncode = (cell = '') => cell.replace(/^`|`$/g, '');

/** Reports names, and defaults of inputs, in which a README table and `action.yml` differ */
export function checkAgainst(kind: string, readmeRows: string[][], declared: { name: string; default?: string; description?: string }[], problems: string[]): void {
	const documented = new Map(readmeRows.map(([name, value]) => [uncode(name), uncode(value)]));
	const names = new Set(declared.map(({ name }) => name));

	declared.forEach(({ name, default: value, description }) => {
		if (!description) problems.push(`action.yml: ${kind} ${name} has no description`);

		if (!documented.has(name)) problems.push(`${kind} ${name} is in action.yml but not in the README`);
		else if (value && documented.get(name) !== value) problems.push(`${kind} ${name}: README default ${documented.get(name)} differs from action.yml's ${value}`);
	});
	[...documented.keys()].filter((name) => !names.has(name)).forEach((name) => problems.push(`README documents the ${kind} ${name}, which action.yml does not have`));
}
