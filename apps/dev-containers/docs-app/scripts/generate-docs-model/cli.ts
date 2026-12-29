import type { CliCommand } from '../../src/model/types';

/** Commands of the README's list: `node .workspace/dev.mjs infra stop   # …` → `infra` */
const documentedCommands = (section: string) => new Set([...section.matchAll(/^node \.workspace\/dev\.mjs (\w+)/gm)].map(([, name]) => name));

/**
 * The CLI reference, from `const USAGE` in `cli/main.mjs`: `  run <app> [script]   one app …`, where a deeper
 * indented line goes on with the summary of the command above it. Reports commands the README does not list, and the reverse.
 */
export function cliCommands(source: string, readmeSection: string, problems: string[]): CliCommand[] {
	const usage = /const USAGE = `([\s\S]*?)`;/.exec(source)?.[1] ?? '';
	const commands = [...usage.matchAll(/^ {2}(\S.*?)(?: {2,}(.*))?$((?:\n {4,}.*$)*)/gm)].map(([, synopsis, summary = '', more]) => ({
		name: synopsis.split(' ')[0],
		synopsis,
		summary: `${summary} ${more}`.replace(/\s+/g, ' ').trim(),
	}));
	const names = new Set(commands.map(({ name }) => name));
	const documented = documentedCommands(readmeSection);

	problems.push(
		...(commands.length ? [] : ['cli/main.mjs: const USAGE not found']),
		...[...names].filter((name) => !documented.has(name)).map((name) => `the CLI's "${name}" is missing from the README's Commands`),
		...[...documented].filter((name) => !names.has(name)).map((name) => `README lists the command "${name}", which the CLI does not have`),
	);

	return commands;
}
