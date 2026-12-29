/**
 * Generates `docs-model.json` for the osw/action docs remote from the action sources.
 *
 * Usage: node -r @swc-node/register libs/action/docs-app/scripts/generate-docs-model.ts [--out <path>] [--strict]
 *   --strict  exit with an error when a module is undocumented
 */
import { join } from 'node:path';
// Relative: plain `node -r @swc-node/register` does not apply tsconfig paths
import { generateApiModel } from '../../../../apps/osw/kit/api/generator';
import { BASE_PATH } from '../src/Docs/base-path';

generateApiModel({
	workspaceRoot: join(__dirname, '../../../..'),
	libRoot: 'libs/action',
	packageName: '@telperion/action',
	tagPrefix: 'action-v',
	basePath: BASE_PATH,
	out: 'libs/action/docs-app/src/generated/docs-model.json',
	rootCategory: 'api',
	categories: {
		api: { title: 'API', description: 'action() and its types, the error of a dropped call, and the predicates that tell results apart.' },
	},
	// Modules whose file name does not name the declaration they are about
	primaries: {
		'action.types': 'Action',
		'action-result': 'isActionSuccess',
	},
	// Internal, not importable from the package
	exclude: ['core/action-state', 'core/call', 'core/lane', 'core/lanes', 'core/run-call'],
});
