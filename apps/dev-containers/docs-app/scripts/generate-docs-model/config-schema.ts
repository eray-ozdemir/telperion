import type { ConfigObject, ConfigValueType, DocsModel } from '../../src/model/types';
import { valueTypeId } from '../../src/model/ids';

/** The part of JSON Schema that `schema/dev-containers.schema.json` uses (see `cli/json-schema.mjs`) */
export interface Schema {
	$ref?: string;
	type?: string | string[];
	description?: string;
	enum?: string[];
	pattern?: string;
	minimum?: number;
	maximum?: number;
	required?: string[];
	items?: Schema;
	properties?: Record<string, Schema>;
	additionalProperties?: boolean | Schema;
	definitions?: Record<string, Schema>;
}

/** Definitions that are explained once, below the tables; the others are described where they are used */
const VALUE_TYPES = ['name', 'path', 'port'];
const refName = ({ $ref = '' }: Schema) => $ref.replace('#/definitions/', '');

/** Reads the objects and value types of the config file from its schema */
export class ConfigSchema {
	constructor(private readonly root: Schema) {}

	/** The reference: every object of the file, top-down, and the value types */
	read(): DocsModel['config'] {
		return { objects: this.#objects(this.root, ''), valueTypes: VALUE_TYPES.map((name) => this.#valueType(name)) };
	}

	/** Follows `$ref`; what is written next to it wins, e.g. a description of its own */
	#resolve(schema: Schema): Schema {
		return { ...this.root.definitions?.[refName(schema)], ...schema };
	}

	#valueType(name: string): ConfigValueType {
		const { description = '', pattern = '' } = this.root.definitions?.[name] ?? {};

		return { name, description, pattern };
	}

	/** The object itself, if it has keys of its own, and those below it */
	#objects(schema: Schema, path: string): ConfigObject[] {
		const { properties = {}, required = [], description = '', additionalProperties } = this.#resolve(schema);
		const entries = Object.entries(properties).filter(([key]) => key !== '$schema');
		const fields = entries.map(([key, value]) => ({
			key,
			type: this.#type(value),
			required: required.includes(key),
			description: this.#resolve(value).description ?? '',
		}));
		const children = entries.flatMap(([key, value]) => this.#objects(value, path ? `${path}.${key}` : key));
		// `apps: { <name>: app }`: the definition's name stands for the key
		const named = typeof additionalProperties === 'object' ? this.#objects(additionalProperties, `${path}.<${refName(additionalProperties)}>`) : [];

		return [...(fields.length ? [{ path, description, fields }] : []), ...children, ...named];
	}

	/** A type as inline markdown: `list of [ports](#type-port)`, `integer, 1 to 6`, `` `none` or `public` `` */
	#type(schema: Schema, plural = false): string {
		const name = refName(schema);
		const suffix = plural ? 's' : '';

		if (VALUE_TYPES.includes(name)) return `[${name}${suffix}](#${valueTypeId(name)})`;

		const resolved = this.#resolve(schema);

		if (resolved.enum) return resolved.enum.map((value) => `\`${value}\``).join(' or ');

		return [resolved.type ?? []].flat().map((type) => this.#typeName(type, resolved, suffix)).join(' or ');
	}

	#typeName(type: string, { items = {}, additionalProperties, minimum, maximum }: Schema, suffix: string): string {
		const names: Record<string, () => string> = {
			array: () => `list of ${this.#type(items, true)}`,
			object: () => (typeof additionalProperties === 'object' && !refName(additionalProperties) ? `object of ${this.#type(additionalProperties, true)}` : 'object'),
			integer: () => `integer${minimum === undefined ? '' : `, ${minimum} to ${maximum}`}`,
		};

		return names[type]?.() ?? `${type}${suffix}`;
	}
}

/**
 * Where the README's Configuration table and the schema name different keys. A key inside an object that the
 * README describes as a whole (`registry`, `apps.<app>.export`) counts as documented.
 */
export function configKeyProblems(objects: ConfigObject[], rows: string[][]): string[] {
	const keys = objects.flatMap(({ path, fields }) => fields.map(({ key }) => (path ? `${path}.${key}` : key)));
	const documented = rows.map(([key = '']) => key.replace(/`/g, ''));

	return [
		...keys.filter((key) => !documented.some((name) => key === name || key.startsWith(`${name}.`) || name.startsWith(`${key}.`))).map((key) => `the schema's "${key}" is missing from the README's Configuration table`),
		...documented.filter((key) => !keys.includes(key)).map((key) => `README documents the key "${key}", which the schema does not have`),
	];
}
