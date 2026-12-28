import { existsSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { oneLine } from './text';

const isProse = (paragraph: string) => !!paragraph && !/^(#|\[!\[|!\[|```|<)/.test(paragraph);

/** First prose paragraph of a library README (after the title and badges), or '' */
export function readmeSummary(workspaceRoot: string, libDir: string): string {
	const path = join(workspaceRoot, libDir, 'README.md');

	if (!existsSync(path)) return '';

	return oneLine(
		readFileSync(path, 'utf8')
			.split(/\r?\n\s*\r?\n/)
			.map((paragraph) => paragraph.trim())
			.find(isProse) ?? '',
	);
}

/**
 * Workspace-relative README of an entry point: next to its source file or one folder up
 * (`libs/elements/src/select/README.md`, `libs/ng-pack/forms/README.md`), never the library's own
 * README, which the reference file links already. Undefined when the entry has none.
 */
export function entryReadme(workspaceRoot: string, libDir: string, file: string): string | undefined {
	const folder = posix.dirname(file);

	return [folder, posix.dirname(folder)]
		.filter((dir) => dir.startsWith(`${libDir}/`))
		.map((dir) => posix.join(dir, 'README.md'))
		.find((path) => existsSync(join(workspaceRoot, path)));
}
