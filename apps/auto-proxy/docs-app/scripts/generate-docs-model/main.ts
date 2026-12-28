/**
 * Generates `docs-model.json` for the osw/auto-proxy docs remote from the README and `examples/`.
 * The README's environment tables are checked against what the image reads (`env-vars.ts`).
 *
 * Usage: node -r @swc-node/register apps/auto-proxy/docs-app/scripts/generate-docs-model/main.ts [--out <path>] [--strict]
 *   --strict  exit with an error when the README and the code disagree, or a link does not resolve
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// Relative: plain `node -r @swc-node/register` does not apply tsconfig paths
import { examples } from '../../../../../apps/osw/kit/build/src/docs-model/examples';
import { parseReadme, rewriteMarkdown, tableRows, type LinkContext } from '../../../../../apps/osw/kit/build/src/docs-model/readme';
import { argValue, writeJson } from '../../../../../apps/osw/kit/build/src/model-cli';
import { resolveVersion } from '../../../../../apps/osw/kit/build/src/resolve-version';
import { REPO_URL } from '../../../../../apps/osw/kit/docs/src/meta/links';
import type { DocsModel } from '../../src/model/types';
import { envProblems } from './env-vars';
import { anchorRoutes, buildPages, exampleRoute } from './pages';

const WORKSPACE_ROOT = join(__dirname, '../../../../..');
const APP = 'apps/auto-proxy';
const APP_ROOT = join(WORKSPACE_ROOT, APP);
const OUT = argValue('--out') ?? join(APP_ROOT, 'docs-app/src/generated/docs-model.json');
const strict = process.argv.includes('--strict');
const readme = parseReadme(readFileSync(join(APP_ROOT, 'README.md'), 'utf8'));
const section = (slug: string) => readme.sections.find((candidate) => candidate.slug === slug)?.body ?? '';
const problems: string[] = envProblems(APP_ROOT, section('environment-variables'));
const links: LinkContext = {
	libRoot: APP,
	workspaceRoot: WORKSPACE_ROOT,
	anchors: anchorRoutes(readme.sections),
	exampleRoute,
	repoUrl: REPO_URL,
	problems,
};
const model: DocsModel = {
	name: 'auto-proxy',
	image: 'telperiontech/auto-proxy',
	version: resolveVersion('auto-proxy-v', WORKSPACE_ROOT),
	intro: rewriteMarkdown(readme.intro, links),
	...buildPages(readme.sections, links),
	examples: examples(join(APP_ROOT, 'examples'), tableRows(section('quick-start')), problems),
};

writeJson(OUT, model);

console.log(`docs-model: ${model.pages.length} pages, ${model.examples.length} examples (v${model.version}) → ${OUT}`);
problems.forEach((problem) => console.warn(`docs-model: ${problem}`));

if (strict && problems.length) {
	console.error(`docs-model: ${problems.length} problem(s); fix them or run without --strict`);
	process.exit(1);
}
