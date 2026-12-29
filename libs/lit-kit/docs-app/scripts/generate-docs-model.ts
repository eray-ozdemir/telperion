/**
 * Generates `docs-model.json` for the osw/lit-kit docs remote from the lit-kit sources.
 *
 * Usage: node -r @swc-node/register libs/lit-kit/docs-app/scripts/generate-docs-model.ts [--out <path>] [--strict]
 *   --strict  exit with an error when a module is undocumented
 */
import { join } from 'node:path';
// Relative: plain `node -r @swc-node/register` does not apply tsconfig paths
import { generateApiModel } from '../../../../apps/osw/kit/api/generator';
import { BASE_PATH } from '../src/Docs/base-path';

generateApiModel({
	workspaceRoot: join(__dirname, '../../../..'),
	libRoot: 'libs/lit-kit',
	packageName: '@telperion/lit-kit',
	tagPrefix: 'lit-kit-v',
	basePath: BASE_PATH,
	out: 'libs/lit-kit/docs-app/src/generated/docs-model.json',
	rootCategory: 'api',
	categories: {
		api: { title: 'API', description: 'Signal-driven element classes, a property decorator backed by a signal, and a controller that follows Observables and async iterables.' },
	},
});
