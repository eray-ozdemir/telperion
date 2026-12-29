/**
 * Generates `docs-model.json` for the osw/analytics docs remote from the analytics sources.
 *
 * Usage: node -r @swc-node/register libs/analytics/docs-app/scripts/generate-docs-model.ts [--out <path>] [--strict]
 *   --strict  exit with an error when a module is undocumented
 */
import { join } from 'node:path';
// Relative: plain `node -r @swc-node/register` does not apply tsconfig paths
import { generateApiModel } from '../../../../apps/osw/kit/api/generator';
import { BASE_PATH } from '../src/Docs/base-path';

generateApiModel({
	workspaceRoot: join(__dirname, '../../../..'),
	libRoot: 'libs/analytics',
	packageName: '@telperion/analytics',
	tagPrefix: 'analytics-v',
	basePath: BASE_PATH,
	out: 'libs/analytics/docs-app/src/generated/docs-model.json',
	categories: {
		core: { title: 'Core', description: 'The consent-gated flow, and the contracts it runs on: purposes, custom events, providers and the page.' },
		privacy: { title: 'Privacy', description: 'What is left of an address: the page view of a route pattern, and the origin of a referrer.' },
		ga4: { title: 'Google Analytics 4', description: 'GA4 through gtag.js as a provider, with Consent Mode v2 and no inline snippet.' },
		csp: { title: 'Content-Security-Policy', description: 'The sources the providers that are on need, by directive.' },
		testing: { title: 'Testing', description: 'An in-memory page, and a provider that records every call it receives.' },
	},
	// Modules whose file name does not name the declaration they are about
	primaries: {
		'core/events': 'AnalyticsEvents',
		'core/page': 'AnalyticsPage',
		'core/provider': 'AnalyticsProvider',
		'core/purposes': 'AnalyticsPurposes',
		'ga4/consent-mode': 'ga4ConsentMode',
	},
});
