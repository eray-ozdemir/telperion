import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PageDoc, Segment } from '../../src/Docs/model/types';
import { APP_ROOT, WORKSPACE_ROOT } from './config';

const LIVE_FENCE = /^```html live\n([\s\S]*?)^```$/m;
/** Prose and live examples in turn: `split` puts the captured example at every odd position */
const segmentsOf = (markdown: string): Segment[] =>
	markdown
		.split(new RegExp(LIVE_FENCE, 'gm'))
		.map((part, index): Segment => (index % 2 ? { type: 'example', html: part.trimEnd() } : { type: 'markdown', source: part.trim() }))
		.filter((segment) => segment.type === 'example' || segment.source);

/** A page of `content/`: `# Title`, a summary paragraph, then the body */
export function readPage(folder: 'charts' | 'guides', id: string): PageDoc {
	const path = `${APP_ROOT}/content/${folder}/${id}.md`;
	const markdown = readFileSync(join(WORKSPACE_ROOT, path), 'utf8').replace(/\r\n?/g, '\n');
	const [, title, summary, body] = /^# (.+)\n\n([\s\S]+?)\n\n([\s\S]*)$/.exec(markdown) ?? [];

	if (!title || !summary) throw new Error(`${path} must start with "# Title", an empty line and a summary paragraph`);

	return { id, title, summary: summary.replace(/\s+/g, ' '), segments: segmentsOf(body) };
}
