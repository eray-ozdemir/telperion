import type { EnvVar } from '../../src/model/types';
import type { GoPackage } from '../../../../../apps/osw/kit/build/src/docs-model/go-source';

type CodeVar = Omit<EnvVar, 'description'>;

/** README defaults that mean "no default" */
const NO_DEFAULT = new Set(['(none)', '(required)', '']);
const unquote = (cell: string) => cell.trim().replace(/^`|`$/g, '');
/** A string constant of another package, e.g. `github.DefaultURL` */
const constant = (packages: Record<string, GoPackage>, reference: string): string | undefined => {
	const [pkg, name] = reference.split('.');

	return new RegExp(`^const ${name} = "([^"]*)"`, 'm').exec(packages[pkg]?.source ?? '')?.[1];
};

/**
 * Every `SWITCHYARD_*` variable `source` reads: with `envx.Or(getenv, "NAME", default)`,
 * `envx.Secret(getenv, "NAME")` (which also reads `NAME_FILE`), `os.Getenv("NAME")` or the
 * agent's `address("NAME", …)`, which must be set. A secret is required when an error says so.
 */
export function codeVars(source: string, packages: Record<string, GoPackage> = {}): CodeVar[] {
	const reads = [...source.matchAll(/\b(envx\.Or|envx\.Secret|os\.Getenv|address)\((?:getenv,\s*)?"(SWITCHYARD_\w+)"(?:,\s*(?:"([^"]*)"|([\w.]+)))?\)?/g)];

	return reads.map(([, read, name, literal, reference]) => ({
		name,
		default: read === 'envx.Or' ? literal || (reference && constant(packages, reference)) || undefined : undefined,
		required: read === 'address' || new RegExp(`"${name}[^"]*(?:must be set|: set )`).test(source),
		fileVariant: read === 'envx.Secret',
	}));
}

/** `ENV NAME=value` lines of the Dockerfile's `runtime` stage */
export function imageVars(dockerfile: string): CodeVar[] {
	const runtime = dockerfile.split(/^FROM /m).find((stage) => /^\S+ AS runtime\b/.test(stage)) ?? '';

	return [...runtime.matchAll(/^ENV (\w+)=(\S+)$/gm)].map(([, name, value]) => ({ name, default: value, required: false, fileVariant: false }));
}

interface ReadmeVar {
	name: string;
	fileVariant: boolean;
	required: boolean;
	default?: string;
	description: string;
}

/** `| Variable | Default | Meaning |` (server) */
export const serverRow = ([name = '', value = '', description = '']: string[]): ReadmeVar => ({
	...variable(name),
	required: value === '(required)',
	default: NO_DEFAULT.has(value) ? undefined : unquote(value),
	description,
});

/** `| Variable | Meaning |` (agent), where what may be left out begins with "Optional:" */
export const agentRow = ([name = '', meaning = '']: string[]): ReadmeVar => {
	const description = meaning.replace(/^Optional: (.)/, (_, first: string) => first.toUpperCase());

	return { ...variable(name), required: description === meaning, description };
};

/** `` `NAME` / `_FILE` `` */
function variable(cell: string): Pick<ReadmeVar, 'name' | 'fileVariant'> {
	const [name, suffix] = cell.split(' / ').map(unquote);

	return { name, fileVariant: suffix === '_FILE' };
}

/** Variables as the code has them, with the README's meanings and in its order; differences are reported */
export function envVars(program: string, code: CodeVar[], readme: ReadmeVar[], problems: string[]): EnvVar[] {
	const found = new Map(code.map((codeVar) => [codeVar.name, codeVar]));
	const documented = new Set(readme.map(({ name }) => name));

	[...found.keys()].filter((name) => !documented.has(name)).forEach((name) => problems.push(`${program} reads ${name}, which the README's table does not have`));

	return readme.flatMap(({ description, ...row }) => {
		const codeVar = found.get(row.name);

		if (!codeVar) {
			problems.push(`README documents ${row.name}, which ${program} does not read`);

			return [];
		}

		(['default', 'required', 'fileVariant'] as const)
			.filter((key) => row[key] !== codeVar[key])
			.forEach((key) => problems.push(`${row.name}: ${key} is ${row[key]} in the README and ${codeVar[key]} in the code`));

		return [{ ...codeVar, description }];
	});
}
