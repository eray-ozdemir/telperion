import type { Field } from '../../src/model/types';

/** `` `token_env` / `token_file` `` → both names; `` `role: router` `` → `role` */
const keysOf = (cell: string) => cell.split(' / ').map((key) => key.trim().replace(/^`|`$/g, '').replace(/:.*$/, ''));

/**
 * The reference of a YAML file: keys and types from its Go struct, meanings and order from a
 * README table (`| Field | Meaning |`), whose rows name a key by its full path or the end of it.
 * A key that only one of the two has is reported.
 */
export function yamlFile(file: string, fields: Field[], readmeRows: string[][], problems: string[]): Field[] {
	const documented = readmeRows.map(([cell = '', description = '']): Field => {
		const found = keysOf(cell).map((key) => {
			const match = fields.find(({ paths: [path] }) => path === key || path.replace(/\[\]$/, '') === key || path.endsWith(`.${key}`));

			if (!match) problems.push(`README documents ${key}, which ${file} does not have`);

			return { paths: match?.paths ?? [key], type: match?.type ?? '' };
		});

		return { paths: found.flatMap(({ paths }) => paths), type: found[0].type, description };
	});
	const names = new Set(documented.flatMap(({ paths }) => paths));

	fields.filter(({ paths: [path] }) => !names.has(path)).forEach(({ paths: [path] }) => problems.push(`${path} of ${file} is missing from the README's table`));

	return documented;
}
