import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SitemapOptions } from '@osw/build';
// Relative: `@osw/docs` also exports React components, which don't load in the webpack config's Node context
import { plainText } from '../../../apps/osw/kit/docs/src/markdown/plain-text';
import { overviewTitle, pageTitle } from '../../../apps/osw/kit/docs/src/meta/page-title';
import type { ChartsModel, PageDoc } from './src/Docs/model/types';

/** Must match `BASE_PATH` in `src/Docs/routing/paths.ts` (not imported: that module pulls in React) */
const BASE_PATH = '/charts';
const MODEL_PATH = join(__dirname, 'src/generated/charts-model.json');
const pageOf = (folder: string) => ({ id, title, summary }: PageDoc) => ({
	path: `${folder}/${id}`,
	title: pageTitle(title, 'charts'),
	description: plainText(summary),
});

/**
 * Home, the charts and the guides from the generated model (`generate-model` runs before the build).
 * Story playgrounds (`/charts/<chart>/<story>`) are left out: they are variations of the chart's page.
 */
export const sitemap: SitemapOptions = {
	dependencies: [MODEL_PATH],
	pages: () => {
		const model: ChartsModel = JSON.parse(readFileSync(MODEL_PATH, 'utf8'));

		return [{ path: BASE_PATH, title: overviewTitle('charts') }, ...model.charts.map(pageOf(BASE_PATH)), ...model.guides.map(pageOf(`${BASE_PATH}/guides`))];
	},
};
