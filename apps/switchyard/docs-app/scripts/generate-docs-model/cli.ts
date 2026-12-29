import type { Program } from '../../src/model/types';
import { docMarkdown, funcDoc, readPackage, type GoPackage } from '../../../../../apps/osw/kit/build/src/docs-model/go-source';

/** `case "backup":` → `backup`, the function of the same package it calls */
function commandFunctions({ source }: GoPackage): Map<string, string> {
	return new Map(
		[...source.matchAll(/case ((?:"[^"]+",?\s*)+):\s*\n\s*(?:os\.Exit\(|if err := )(\w+)\(/g)].flatMap(([, names, fn]) =>
			[...names.matchAll(/"([^"]+)"/g)].map(([, name]) => [name, fn] as const),
		),
	);
}

/** A function's doc comment, without a first line that repeats the synopsis (`backup: switchyard backup FILE|-`) */
function detailsOf(main: GoPackage, fn: string): string {
	const lines = funcDoc(main, fn) ?? [];

	return docMarkdown(lines[0]?.startsWith(`${fn}:`) ? lines.slice(1) : lines, { name: fn }).trim();
}

/** The commands of `cmd/<name>`: synopses and summaries from its usage text, details from each command's function */
export function program(libRoot: string, name: string, problems: string[]): Program {
	const main = readPackage(libRoot, `cmd/${name}`);
	const functions = commandFunctions(main);
	// The paragraph below the `usage:` line; the agent's text goes on with its settings
	const [, commands = ''] = /const usage = `([\s\S]*?)`/.exec(main.source)?.[1].split('\n\n') ?? [];
	const lines = [...commands.matchAll(/^ {2}(\S.*?) {2,}(.+)$/gm)];

	if (!lines.length) problems.push(`cmd/${name}: no commands in const usage`);

	return {
		name,
		commands: lines.map(([, synopsis, summary]) => {
			const fn = functions.get(synopsis.split(' ')[0]);

			return { synopsis: synopsis.startsWith('(') ? '' : synopsis, summary, details: fn ? detailsOf(main, fn) : '' };
		}),
	};
}
