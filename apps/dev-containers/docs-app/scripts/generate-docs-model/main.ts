/**
 * Generates `docs-model.json` for the osw/dev-containers docs remote: guides from the README, the CLI reference from
 * the usage text in `cli/main.mjs`, the config reference from the JSON schema, and the bootstrap file.
 *
 * Usage: node -r @swc-node/register apps/dev-containers/docs-app/scripts/generate-docs-model/main.ts [--out <path>] [--strict]
 *   --strict  exit with an error when the README and the code disagree, or a link does not resolve
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// Relative: plain `node -r @swc-node/register` does not apply tsconfig paths
import { firstTable, parseReadme, rewriteMarkdown, type LinkContext } from '../../../../../apps/osw/kit/build/src/docs-model/readme';
import { argValue, writeJson } from '../../../../../apps/osw/kit/build/src/model-cli';
import { resolveVersion } from '../../../../../apps/osw/kit/build/src/resolve-version';
import { REPO_URL } from '../../../../../apps/osw/kit/docs/src/meta/links';
import type { DocsModel } from '../../src/model/types';
import { cliCommands } from './cli';
import { configKeyProblems, ConfigSchema, type Schema } from './config-schema';
import { anchorRoutes, buildPages, pagePath } from './pages';
import { splitSubsections } from './readme-sections';

const WORKSPACE_ROOT = join(__dirname, '../../../../..');
const APP = 'apps/dev-containers';
const APP_ROOT = join(WORKSPACE_ROOT, APP);
const OUT = argValue('--out') ?? join(APP_ROOT, 'docs-app/src/generated/docs-model.json');
const strict = process.argv.includes('--strict');
const problems: string[] = [];
const read = (path: string) => readFileSync(join(APP_ROOT, path), 'utf8').replace(/\r\n/g, '\n');
// The bootstrap file has a page of its own here
const readme = parseReadme(read('README.md').replaceAll('](bootstrap/dev.mjs)', '](#bootstrap-file)'));
const sections = splitSubsections(readme);
const section = (slug: string) => sections.find((candidate) => candidate.slug === slug)?.body ?? '';
const links: LinkContext = {
	libRoot: APP,
	workspaceRoot: WORKSPACE_ROOT,
	anchors: anchorRoutes(sections),
	// The app has no `examples/`
	exampleRoute: () => pagePath('setting-up-a-project'),
	repoUrl: REPO_URL,
	problems,
};
const config = new ConfigSchema(JSON.parse(read('schema/dev-containers.schema.json')) as Schema).read();
const model: DocsModel = {
	name: 'dev-containers',
	image: 'telperiontech/dev-containers',
	version: resolveVersion('dev-containers-v', WORKSPACE_ROOT),
	intro: rewriteMarkdown(readme.intro, links),
	...buildPages(sections, links),
	cli: cliCommands(read('cli/main.mjs'), section('commands'), problems),
	config,
	bootstrap: read('bootstrap/dev.mjs').trimEnd(),
};

problems.push(...configKeyProblems(config.objects, firstTable(section('configuration'))));
writeJson(OUT, model);

console.log(`docs-model: ${model.pages.length} pages, ${model.cli.length} commands, ${config.objects.length} config objects (v${model.version}) → ${OUT}`);
problems.forEach((problem) => console.warn(`docs-model: ${problem}`));

if (strict && problems.length) {
	console.error(`docs-model: ${problems.length} problem(s); fix them or run without --strict`);
	process.exit(1);
}
