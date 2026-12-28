import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tableRows } from '../../../../../apps/osw/kit/build/src/docs-model/readme';

const MODES = [
	{ mode: 'server', heading: 'Server', template: 'frps.toml.template' },
	{ mode: 'client', heading: 'Client', template: 'frpc.toml.template' },
];
/** README defaults of variables the entrypoint gives no default */
const NO_DEFAULT = new Set(['(none)', '(required)']);

/**
 * Variables that end up in a mode's generated config, with their defaults: the template's `${NAME}` placeholders,
 * and the token, which the entrypoint writes as the `AUTH_SECTION`. Defaults are the entrypoint's
 * `export NAME=${NAME:-default}` in the mode's `case`.
 */
function configVars(entrypoint: string, template: string, mode: string): Map<string, string> {
	const branch = entrypoint.split(`\n    "${mode}")\n`)[1]?.split('\n        ;;')[0] ?? '';
	const defaults = new Map([...branch.matchAll(/export (\w+)=\$\{\1:-"?([^}"]*)"?\}/g)].map(([, name, value]) => [name, value]));
	const names = [...template.matchAll(/\$\{(\w+)\}/g)].map(([, name]) => (name === 'AUTH_SECTION' ? 'AUTH_TOKEN' : name));

	return new Map([['MODE', /^MODE=\$\{MODE:-(\w+)\}/m.exec(entrypoint)?.[1] ?? ''], ...names.map((name) => [name, defaults.get(name) ?? ''] as const)]);
}

/** Where the README's tables of the two modes differ from the variables, and defaults, that the image reads */
export function envProblems(appRoot: string, section: string): string[] {
	const entrypoint = readFileSync(join(appRoot, 'entrypoint.sh'), 'utf8');

	return MODES.flatMap(({ mode, heading, template }) => {
		const used = configVars(entrypoint, readFileSync(join(appRoot, template), 'utf8'), mode);
		const table = section.split(/^### /m).find((part) => part.startsWith(`${heading}\n`)) ?? '';
		const documented = new Map(
			tableRows(table).map(([name = '', value = '']) => [name.replace(/`/g, ''), NO_DEFAULT.has(value) ? '' : value.replace(/`/g, '')]),
		);

		return [
			...[...used].filter(([name]) => !documented.has(name)).map(([name]) => `${mode}: ${name} is read by the image but missing from the README's table`),
			...[...documented].filter(([name]) => !used.has(name)).map(([name]) => `${mode}: README documents ${name}, which has no effect`),
			...[...documented]
				.filter(([name, value]) => used.has(name) && used.get(name) !== value)
				.map(([name, value]) => `${mode}: README default "${value}" of ${name} differs from the code's "${used.get(name)}"`),
		];
	});
}
