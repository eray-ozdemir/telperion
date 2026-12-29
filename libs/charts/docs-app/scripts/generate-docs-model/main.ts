/**
 * Generates `charts-model.json` for the osw/charts docs remote from the Custom Elements Manifest
 * (`nx run osw/charts:analyze`) and the pages in `content/`.
 *
 * Usage: node -r @swc-node/register libs/charts/docs-app/scripts/generate-docs-model/main.ts [--out <path>] [--strict]
 *   --strict  exit with an error when the pages and the library disagree
 */
import { join } from 'node:path';
// Relative: plain `node -r @swc-node/register` does not apply tsconfig paths
import { argValue, writeJson } from '../../../../../apps/osw/kit/build/src/model-cli';
import { resolveVersion } from '../../../../../apps/osw/kit/build/src/resolve-version';
import { buildModel } from './build-model';
import { DEFAULT_OUT, TAG_PREFIX, WORKSPACE_ROOT } from './config';
import { readElements } from './manifest';
import { problemsOf } from './verify';

const out = join(WORKSPACE_ROOT, argValue('--out') ?? DEFAULT_OUT);
const elements = readElements();
const model = buildModel(elements, resolveVersion(TAG_PREFIX, WORKSPACE_ROOT));
const problems = problemsOf(model, elements);

writeJson(out, model);
console.log(`Wrote ${model.charts.length} charts and ${model.guides.length} guides (v${model.version}) to ${out}`);
problems.forEach((problem) => console.warn(`  problem: ${problem}`));
process.exitCode = problems.length && process.argv.includes('--strict') ? 1 : 0;
