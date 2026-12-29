/**
 * Generates `docs-model.json` for the osw/switchyard docs remote. Switchyard is written in Go,
 * so the model is read from its README (guides), its Go sources and Dockerfile (references:
 * settings, config files, HTTP API, commands) and `examples/`. No Go toolchain is needed.
 *
 * Usage: node -r @swc-node/register apps/switchyard/docs-app/scripts/generate-docs-model/main.ts [--out <path>] [--strict]
 *   --strict  exit with an error when the README and the code disagree, or a link does not resolve
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// Relative: plain `node -r @swc-node/register` does not apply tsconfig paths
import { anchorRoutes, readSite, siblingLinks } from '../../../../../actions/runner-route/docs-app/scripts/generate-docs-model/site-readme';
import { RUNNER_ROUTE_SITE } from '../../../../../actions/runner-route/docs-app/src/model/site';
import { readPackage } from '../../../../../apps/osw/kit/build/src/docs-model/go-source';
import { firstTable, rewriteMarkdown, tableRows, type LinkContext } from '../../../../../apps/osw/kit/build/src/docs-model/readme';
import { argValue, writeJson } from '../../../../../apps/osw/kit/build/src/model-cli';
import { resolveVersion } from '../../../../../apps/osw/kit/build/src/resolve-version';
import { REPO_URL } from '../../../../../apps/osw/kit/docs/src/meta/links';
import { SWITCHYARD_SITE as SITE } from '../../src/model/site';
import type { DocsModel } from '../../src/model/types';
import { program } from './cli';
import { agentRow, codeVars, envVars, imageVars, serverRow } from './env-vars';
import { exampleFiles } from './example-files';
import { structFields } from './go-fields';
import { listeners } from './listeners';
import { buildPages, exampleRoute } from './pages';
import { yamlFile } from './yaml-file';

const WORKSPACE_ROOT = join(__dirname, '../../../../..');
const LIB_ROOT = join(WORKSPACE_ROOT, SITE.root);
const OUT = argValue('--out') ?? join(LIB_ROOT, 'docs-app/src/generated/docs-model.json');
const strict = process.argv.includes('--strict');
const problems: string[] = [];
const { intro, sections } = readSite(SITE, WORKSPACE_ROOT);
const section = (slug: string) => sections.find((candidate) => candidate.slug === slug)?.body ?? '';
const go = (dir: string) => readPackage(LIB_ROOT, dir);
const runnerRoute = siblingLinks(RUNNER_ROUTE_SITE, WORKSPACE_ROOT);
const links: LinkContext = {
	libRoot: SITE.root,
	workspaceRoot: WORKSPACE_ROOT,
	anchors: new Map([...anchorRoutes(SITE, sections), ...runnerRoute.anchors]),
	exampleRoute,
	repoUrl: REPO_URL,
	problems,
};
const toDocs = (markdown: string) => rewriteMarkdown(runnerRoute.link(markdown), links);
const described = <T extends { description: string }>(items: T[]) => items.map((item) => ({ ...item, description: toDocs(item.description) }));
const serverVars = [...codeVars(go('cmd/switchyard').source, { github: go('internal/github') }), ...imageVars(readFileSync(join(LIB_ROOT, 'Dockerfile'), 'utf8'))];
const agentVars = [go('internal/agent'), go('cmd/switchyard-agent')].flatMap(({ source }) => codeVars(source));
const agentExamples = tableRows(section('agent')).filter(([, link = '']) => link.includes('](examples/'));
const model: DocsModel = {
	name: SITE.name,
	image: 'telperiontech/switchyard',
	version: resolveVersion('switchyard-v', WORKSPACE_ROOT),
	intro: toDocs(intro),
	...buildPages(sections, links, runnerRoute.link),
	serverEnv: described(envVars('the server', serverVars, firstTable(section('settings')).map(serverRow), problems)),
	agentEnv: described(envVars('the agent', agentVars, firstTable(section('agent')).map(agentRow), problems)),
	configFile: described(yamlFile('the config file', structFields(go('internal/config'), 'file', problems), firstTable(section('config')), problems)),
	groupsFile: described(yamlFile('the groups file', structFields(go('internal/agent'), 'groupsFile', problems), firstTable(section('what-a-machine-offers')), problems)),
	api: listeners(LIB_ROOT, problems),
	programs: ['switchyard', 'switchyard-agent'].map((name) => program(LIB_ROOT, name, problems)),
	examples: exampleFiles(join(LIB_ROOT, 'examples'), agentExamples, problems),
};

writeJson(OUT, model);

const count = <T>(lists: T[][]) => lists.flat().length;

console.log(
	`docs-model: ${model.pages.length} pages, ${count([model.serverEnv, model.agentEnv])} variables, ${count([model.configFile, model.groupsFile])} config keys, ` +
		`${count(model.api.map(({ routes }) => routes))} API routes, ${count(model.programs.map(({ commands }) => commands))} commands, ` +
		`${model.examples.length} examples (v${model.version}) → ${OUT}`,
);
problems.forEach((problem) => console.warn(`docs-model: ${problem}`));

if (strict && problems.length) {
	console.error(`docs-model: ${problems.length} problem(s); fix them or run without --strict`);
	process.exit(1);
}
