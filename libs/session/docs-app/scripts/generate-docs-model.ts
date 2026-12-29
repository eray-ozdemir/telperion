/**
 * Generates `docs-model.json` for the osw/session docs remote from the session sources.
 *
 * Usage: node -r @swc-node/register libs/session/docs-app/scripts/generate-docs-model.ts [--out <path>] [--strict]
 *   --strict  exit with an error when a module is undocumented
 */
import { join } from 'node:path';
// Relative: plain `node -r @swc-node/register` does not apply tsconfig paths
import { generateApiModel } from '../../../../apps/osw/kit/api/generator';
import { BASE_PATH } from '../src/Docs/base-path';

generateApiModel({
	workspaceRoot: join(__dirname, '../../../..'),
	libRoot: 'libs/session',
	packageName: '@telperion/session',
	tagPrefix: 'session-v',
	basePath: BASE_PATH,
	out: 'libs/session/docs-app/src/generated/docs-model.json',
	rootCategory: 'api',
	categories: {
		api: { title: 'Session', description: 'createSession() and its types, the two sources that come with it, and a value that runs out.' },
		http: { title: 'HTTP', description: 'fetch with a session: the access token, one renewal and one repeat, and what a failed answer says about the session.' },
	},
	// Modules whose file name does not name the declaration they are about
	primaries: {
		'session.types': 'Session',
		'session-source': 'SessionSource',
	},
	// Internal, not importable from the package
	exclude: [
		'core/awake',
		'core/exclusively',
		'core/facet-events',
		'core/live-session',
		'core/replayed',
		'core/session-model',
	],
});
