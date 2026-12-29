import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseSass } from './parse';
import { toMarkdown } from './to-markdown';

interface SassApiPaths {
	/** The stylesheet to document */
	source: string;
	/** The markdown file to write */
	out: string;
}

/** Writes the Sass API page from the `///` comments of a stylesheet; throws when something public has none */
export function generateSassApi({ source, out }: SassApiPaths): void {
	const items = parseSass(readFileSync(source, 'utf8'));
	const undocumented = items.filter((item) => !item.description).map((item) => item.name);

	if (!items.length || undocumented.length) throw new Error(`${source}: missing doc comments (${undocumented.join(', ') || 'nothing found'})`);

	mkdirSync(dirname(out), { recursive: true });
	writeFileSync(out, toMarkdown(items));
	console.log(`sass-api: ${items.length} mixins, functions and variables → ${out}`);
}
