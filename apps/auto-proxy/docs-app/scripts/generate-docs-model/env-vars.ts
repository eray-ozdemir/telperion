import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tableRows } from '../../../../../apps/osw/kit/build/src/docs-model/readme';

/** Set on the services' containers; the templates read them as `Env.NAME` of a container, without a default */
const SERVICE_VARIABLES = ['HOST_MAPPING', 'CUSTOM_HEADERS'];

/**
 * Variables of the nginx templates, `{{ $http_ports := split (coalesce $.Env.HTTP_PORTS "80,8080") "," }}`,
 * whose template variable is used after its assignment. An unused one has no effect.
 */
function templateVars(template: string): [string, string][] {
	return [...template.matchAll(/\{\{ (\$\w+) := .*?coalesce \$\.Env\.(\w+) "([^"]*)"/g)]
		.filter(([, variable]) => new RegExp(`\\${variable}\\b(?! :=)`).test(template))
		.map(([, , name, value]) => [name, value]);
}

/** Names the scripts use only among themselves */
const INTERNAL = new Set(['SOCKET_FILE']);
/** Variables of the scripts: `CERT_DIR="${CERT_DIR:-/etc/nginx/certs}"`. An `export` only sets a default for others. */
const scriptVars = (script: string) =>
	[...script.matchAll(/^\s*(?:local )?(\w+)="\$\{\1:-([^}]*)\}"/gm)].map(([, name, value]): [string, string] => [name, value]).filter(([name]) => !INTERNAL.has(name));
/** Not part of the image */
const TEST_SCRIPT = 'test.sh';
const read = (root: string, extension: string) =>
	readdirSync(root)
		.filter((file) => file.endsWith(extension) && file !== TEST_SCRIPT)
		.map((file) => readFileSync(join(root, file), 'utf8'));

/** Where the README's environment tables differ from the variables, and defaults, that the image reads */
export function envProblems(appRoot: string, section: string): string[] {
	const used = new Map([...read(appRoot, '.sh').flatMap(scriptVars), ...read(appRoot, '.tmpl').flatMap(templateVars)]);
	const documented = new Map(
		tableRows(section).flatMap(([name = '', value = '']) => {
			const variable = name.replace(/`/g, '');

			return SERVICE_VARIABLES.includes(variable) ? [] : [[variable, value === '(empty)' ? '' : value.replace(/`/g, '')] as const];
		}),
	);

	return [
		...[...used].filter(([name]) => !documented.has(name)).map(([name]) => `${name} is read by the image but missing from the README's tables`),
		...[...documented].filter(([name]) => !used.has(name)).map(([name]) => `README documents ${name}, which nothing reads`),
		...[...documented]
			.filter(([name, value]) => used.has(name) && used.get(name) !== value)
			.map(([name, value]) => `${name}: README default "${value}" differs from the code's "${used.get(name)}"`),
	];
}
