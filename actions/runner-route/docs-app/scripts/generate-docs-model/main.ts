/**
 * Generates `docs-model.json` for the osw/runner-route docs remote: guides from the action's
 * README, inputs and outputs from its `action.yml`.
 *
 * Usage: node -r @swc-node/register actions/runner-route/docs-app/scripts/generate-docs-model/main.ts [--out <path>] [--strict]
 *   --strict  exit with an error when the README and action.yml disagree, or a link does not resolve
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// Relative: plain `node -r @swc-node/register` does not apply tsconfig paths
import { firstTable, rewriteMarkdown, type LinkContext } from '../../../../../apps/osw/kit/build/src/docs-model/readme';
import { argValue, writeJson } from '../../../../../apps/osw/kit/build/src/model-cli';
import { resolveVersion } from '../../../../../apps/osw/kit/build/src/resolve-version';
import { REPO_URL } from '../../../../../apps/osw/kit/docs/src/meta/links';
import { SWITCHYARD_SITE } from '../../../../../apps/switchyard/docs-app/src/model/site';
import { RUNNER_ROUTE_SITE as SITE } from '../../src/model/site';
import type { DocsModel } from '../../src/model/types';
import { actionInputs, actionOutputs, checkAgainst } from './action-yml';
import { buildPages } from './pages';
import { anchorRoutes, readSite, siblingLinks } from './site-readme';

const WORKSPACE_ROOT = join(__dirname, '../../../../..');
const OUT = argValue('--out') ?? join(WORKSPACE_ROOT, SITE.root, 'docs-app/src/generated/docs-model.json');
const strict = process.argv.includes('--strict');
const problems: string[] = [];
const { intro, sections } = readSite(SITE, WORKSPACE_ROOT);
const tableOf = (slug: string) => firstTable(sections.find((section) => section.slug === slug)?.body ?? '');
const switchyard = siblingLinks(SWITCHYARD_SITE, WORKSPACE_ROOT);
const links: LinkContext = {
	libRoot: SITE.root,
	workspaceRoot: WORKSPACE_ROOT,
	anchors: new Map([...anchorRoutes(SITE, sections), ...switchyard.anchors]),
	exampleRoute: () => SITE.basePath,
	repoUrl: REPO_URL,
	problems,
};
const actionYml = readFileSync(join(WORKSPACE_ROOT, SITE.root, 'action.yml'), 'utf8').replace(/\r\n/g, '\n');
const inputs = actionInputs(actionYml);
const outputs = actionOutputs(actionYml);
const version = resolveVersion('runner-route-v', WORKSPACE_ROOT);
const model: DocsModel = {
	name: SITE.name,
	uses: `telperiontech/telperion/${SITE.root}@runner-route-v${version}`,
	version,
	intro: rewriteMarkdown(switchyard.link(intro), links),
	...buildPages(sections, links, switchyard.link),
	inputs,
	outputs,
};

checkAgainst('input', tableOf('inputs'), inputs, problems);
// The second column of the outputs table is the description, which has no counterpart to compare
checkAgainst('output', tableOf('outputs'), outputs, problems);
writeJson(OUT, model);
console.log(`docs-model: ${model.pages.length} pages, ${inputs.length} inputs, ${outputs.length} outputs (v${version}) → ${OUT}`);
problems.forEach((problem) => console.warn(`docs-model: ${problem}`));

if (strict && problems.length) {
	console.error(`docs-model: ${problems.length} problem(s); fix them or run without --strict`);
	process.exit(1);
}
