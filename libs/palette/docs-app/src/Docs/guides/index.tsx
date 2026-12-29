import type { ReactNode } from 'react';
import { GuideArticle, type ApiGuide } from '@osw/api';
import sassApi from '../../generated/sass-api.md';
import { PalettePlayground } from '../../playground';
import { GUIDE_CATALOG, type GuideId } from './catalog';
import contrastTests from './content/contrast-tests.md';
import elements from './content/elements.md';
import lightAndDark from './content/light-and-dark.md';
import playground from './content/playground.md';
import sass from './content/sass.md';
import staticAndRuntime from './content/static-and-runtime.md';
import tailwind from './content/tailwind.md';

const CONTENT: Record<GuideId, { source: string; demos?: Record<string, ReactNode> }> = {
	playground: { source: playground, demos: { palette: <PalettePlayground /> } },
	sass: { source: sass },
	'static-and-runtime': { source: staticAndRuntime },
	'light-and-dark': { source: lightAndDark },
	tailwind: { source: tailwind },
	elements: { source: elements },
	'contrast-tests': { source: contrastTests },
	'sass-api': { source: sassApi },
};

/** The guide pages for `createApiDocs`, from the catalog and their markdown */
export const guides: readonly ApiGuide[] = GUIDE_CATALOG.map(({ id, title, summary }) => ({
	id,
	title,
	summary,
	page: () => <GuideArticle title={title} summary={summary} {...CONTENT[id]} />,
}));
