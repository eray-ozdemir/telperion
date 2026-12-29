/**
 * Generates the osw/palette docs remote's data from the palette sources: `docs-model.json` from the
 * TypeScript modules and `sass-api.md` from the doc comments of `_index.scss`.
 *
 * Usage: node -r @swc-node/register libs/palette/docs-app/scripts/generate-docs-model.ts [--out <path>] [--strict]
 *   --strict  exit with an error when a module is undocumented
 *
 * An undocumented public mixin, function or variable of the stylesheet is always an error.
 */
import { join } from 'node:path';
// Relative: plain `node -r @swc-node/register` does not apply tsconfig paths
import { generateApiModel } from '../../../../apps/osw/kit/api/generator';
import { BASE_PATH } from '../src/Docs/base-path';
import { generateSassApi } from './sass-api/generate';

const workspaceRoot = join(__dirname, '../../../..');

generateSassApi({
	source: join(workspaceRoot, 'libs/palette/src/_index.scss'),
	out: join(workspaceRoot, 'libs/palette/docs-app/src/generated/sass-api.md'),
});

generateApiModel({
	workspaceRoot,
	libRoot: 'libs/palette',
	packageName: '@telperion/palette',
	tagPrefix: 'palette-v',
	basePath: BASE_PATH,
	out: 'libs/palette/docs-app/src/generated/docs-model.json',
	rootCategory: 'typescript',
	categories: {
		typescript: { title: 'TypeScript', description: 'The palette computed from the same config as the Sass mixins, for contrast checks in tests.' },
	},
	primaries: { 'tp-color': 'TP_COLOR_NAMES' },
});
